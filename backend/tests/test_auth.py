import time
from types import SimpleNamespace as NS
from unittest.mock import Mock
from uuid import uuid4

import jwt
import pytest
from clerk_backend_api import Clerk
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric import rsa
from fastapi import HTTPException

from app.auth import Link
from app.bootstrap import bootstrap
from app.db import User, session
from app.identity import authenticate
from app.main import app

issuer = "https://unit.clerk.accounts.dev"
origin = "http://localhost:8131"
private = rsa.generate_private_key(public_exponent=65537, key_size=2048)
foreign = rsa.generate_private_key(public_exponent=65537, key_size=2048)


@pytest.fixture
def verified(client, monkeypatch):
    app.dependency_overrides.pop(authenticate)
    monkeypatch.setenv("CLERK_AUTHORIZED_PARTIES", origin)
    monkeypatch.setenv("CLERK_ISSUER", issuer)
    monkeypatch.setenv(
        "CLERK_JWT_KEY",
        private.public_key()
        .public_bytes(
            serialization.Encoding.PEM, serialization.PublicFormat.SubjectPublicKeyInfo
        )
        .decode(),
    )
    sdk = Clerk(bearer_auth="sk_test_fixture")
    remote = NS(
        authenticate_request=sdk.authenticate_request, sessions=Mock(), users=Mock()
    )
    remote.sessions.get.return_value = NS(
        id="sess_1",
        user_id="user_admin",
        expire_at=(time.time() + 60) * 1000,
        status="active",
    )
    remote.users.get.return_value = NS(
        id="user_admin",
        banned=False,
        locked=False,
        primary_email_address_id="e",
        email_addresses=[
            NS(
                id="e",
                verification=NS(status="verified"),
                email_address="different@arce.test",
            )
        ],
        first_name="A",
        last_name="B",
    )
    monkeypatch.setattr("app.identity.client", lambda: remote)
    return remote


def token(key=private, **claims):
    now = int(time.time())
    payload = dict(
        sub="user_admin",
        sid="sess_1",
        iss=issuer,
        azp=origin,
        iat=now - 10,
        nbf=now - 10,
        exp=now + 60,
        v=2,
    )
    payload.update(claims)
    return "Bearer " + jwt.encode(
        payload,
        key,
        algorithm="RS256",
        headers={"kid": "local", "cat": "cl_B7d4PD111AAA"},
    )


def test_issuance_clock_difference_does_not_extend_expiry(client, verified):
    now = int(time.time())
    client.headers["Authorization"] = token(iat=now + 2)
    assert client.get("auth/me").status_code == 200
    client.headers["Authorization"] = token(exp=now - 1)
    assert client.get("auth/me").status_code == 401


def test_valid(client, verified):
    client.headers["Authorization"] = token(role="READ_ONLY")
    response = client.get("auth/me")
    assert response.status_code == 200, response.text
    assert response.json()["role"] == "ADMIN" and "password_hash" not in response.text
    assert (
        client.get("contracts", headers={"Origin": "https://other.example"}).status_code
        == 403
    )
    verified.sessions.get.return_value.status = "revoked"
    assert client.get("contracts").status_code == 401


@pytest.mark.parametrize(
    "value",
    [
        "",
        "Bearer bad",
        token(foreign),
        token(exp=1),
        token(iss="https://other.example"),
        token(azp="https://other.example"),
        token(sts="pending"),
        token(nbf=int(time.time()) + 500),
    ],
)
def test_invalid(client, verified, value):
    client.headers["Authorization"] = value
    assert client.get("contracts").status_code == 401
    verified.sessions.get.assert_not_called()


@pytest.mark.parametrize(
    "state", ["locked", "banned", "deleted", "unverified", "missing", "unavailable"]
)
def test_external_state(client, verified, state):
    client.headers["Authorization"] = token()
    u = verified.users.get.return_value
    if state == "unverified":
        u.email_addresses[0].verification.status = "unverified"
    elif state == "missing":
        u.email_addresses = []
    elif state == "unavailable":
        verified.users.get.side_effect = TimeoutError()
    else:
        setattr(u, state, True)
    assert client.get("contracts").status_code == (
        {"unavailable": 503, "missing": 403, "unverified": 403}.get(state, 401)
    )


def test_membership(client):
    assert (
        client.post(
            "users", json={"clerk_user_id": "user_reader", "role": "ADMIN"}
        ).status_code
        == 422
    )
    member = client.post("users", json={"clerk_user_id": "user_reader"}).json()
    assert member["role"] == "READ_ONLY"
    assert (
        client.post("users", json={"clerk_user_id": "user_reader"}).status_code == 409
    )
    path = "contracts/" + str(uuid4())
    client.headers["Authorization"] = "Bearer user_unknown"
    assert client.get(path).status_code == 403
    client.headers["Authorization"] = "Bearer user_reader"
    assert client.get("contracts").status_code == 200
    for name in (
        "users",
        "contracts",
        "policies",
        path + "/analyze",
        "findings/" + str(uuid4()) + "/review",
        path + "/documents",
    ):
        assert client.post(name, json={}).status_code == 403
    assert client.get("audit/verify").status_code == 403
    assert (
        client.put(
            "users/" + member["id"], json=dict(role="ADMIN", is_active=True)
        ).status_code
        == 403
    )
    client.headers["Authorization"] = "Bearer user_admin"
    assert (
        client.put(
            "users/" + member["id"], json=dict(role="REVIEWER", is_active=False)
        ).status_code
        == 200
    )
    client.headers["Authorization"] = "Bearer user_reader"
    assert client.get("overview").status_code == 403


def test_link_and_bootstrap(client, monkeypatch):
    for db in app.dependency_overrides[session]():
        legacy = User(full_name="Old", email="legacy@arce.test", role="REVIEWER")
        db.add(legacy)
        db.commit()
        old = str(legacy.id)
        with pytest.raises(HTTPException):
            bootstrap(db, Link(clerk_user_id="user_extra"))
    assert (
        client.post("users", json={"clerk_user_id": "user_legacy"}).status_code == 409
    )
    client.headers["Authorization"] = "Bearer user_legacy"
    assert client.get("contracts").status_code == 403
    client.headers["Authorization"] = "Bearer user_admin"
    result = client.post(
        "users", json={"clerk_user_id": "user_legacy", "internal_id": old}
    ).json()
    assert result["role"] == "REVIEWER" and result["id"] == old
    client.headers["Authorization"] = "Bearer user_legacy"
    assert client.post("policies", json={}).status_code == 403
    assert client.get("users").status_code == 403


def test_removed(client):
    for name in ("auth/login", "auth/logout", "auth/register", "auth/reset"):
        assert client.post(name, json={}).status_code == 404
    assert client.delete("audit/" + str(uuid4())).status_code in (404, 405)


def test_cookie_and_header_confusion(client, verified):
    client.headers.pop("Authorization")
    client.cookies.set("__session", token().split()[1])
    assert client.get("contracts").status_code == 401
    assert (
        client.get(
            "contracts",
            headers=[("Authorization", token()), ("Authorization", token())],
        ).status_code
        == 401
    )
    assert client.get("openapi.json").status_code == 401
    assert client.get("ready").status_code == 200
    verified.sessions.get.assert_not_called()


def test_bootstrap_once(client):
    from sqlalchemy import select

    for db in app.dependency_overrides[session]():
        existing = db.scalar(select(User))
        existing.clerk_user_id = None
        db.commit()
        linked = bootstrap(
            db, Link(clerk_user_id="user_operator", internal_id=existing.id)
        )
        assert linked.id == existing.id and linked.role == "ADMIN"
        db.commit()
        with pytest.raises(HTTPException):
            bootstrap(db, Link(clerk_user_id="user_second"))


def test_spoofed_role(client, verified):
    client.headers["Authorization"] = token(
        sub="user_stranger", role="ADMIN", email="admin@arce.test"
    )
    verified.sessions.get.return_value.user_id = "user_stranger"
    verified.users.get.return_value.id = "user_stranger"
    verified.users.get.return_value.email_addresses[0].email_address = "admin@arce.test"
    assert client.get("users").status_code == 403


def test_admission_chain(client):
    member = {"clerk_user_id": "user_fresh"}
    uri = "users/" + client.post("users", json=member).json()["id"]
    assert client.post("users", json=member).status_code == 409
    for active in [True, False, True]:
        assert (
            client.put(uri, json={"role": "REVIEWER", "is_active": active}).status_code
            == 200
        )
        client.headers["Authorization"] = "Bearer user_fresh"
        assert client.get("users/history").status_code == 403
        assert client.get("contracts").status_code == (200 if active else 403)
        client.headers["Authorization"] = "Bearer user_admin"
    events = client.get("users/history").json()
    assert len(events) == 4 and all(
        "users/" + e["member_id"] == uri and e["actor_id"] != e["member_id"]
        for e in events
    )
    assert client.get("overview").json()["activity"] == []
    assert client.get("audit/verify").json()["valid"]
