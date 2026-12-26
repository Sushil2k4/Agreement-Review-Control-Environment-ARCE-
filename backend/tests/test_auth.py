import pytest
from sqlalchemy import select

from app.auth import hasher
from app.db import User, session
from app.main import app


def test_session(client):
    assert next(iter(client.cookies.jar)).has_nonstandard_attr("HttpOnly")
    assert "password_hash" not in client.get("auth/me").text
    assert client.post("auth/logout").status_code == 200
    assert client.get("contracts").status_code == 401
    assert (
        client.post(
            "auth/login", json={"email": "admin@arce.test", "password": "bad"}
        ).status_code
        == 401
    )
    for db in app.dependency_overrides[session]():
        assert hasher.verify(
            db.scalar(select(User.password_hash)), "Fixture only passphrase"
        )


def test_csrf(client):
    assert (
        client.post(
            "contracts", headers={"sec-fetch-site": "cross-site"}, json={"name": "x"}
        ).status_code
        == 403
    )
    del client.headers["X-ARCE"]
    assert client.post("auth/logout").status_code == 403


@pytest.mark.parametrize("role", ["REVIEWER", "READ_ONLY"])
def test_roles(client, role):
    credentials = dict(email="Case@arce.test", password="Only for fixture 123")
    u = client.post(
        "users", json=dict(**credentials, role=role, full_name="User")
    ).json()
    assert u["email"] == "case@arce.test"
    admin = client.cookies.get("arce")
    client.cookies.clear()
    assert client.post("auth/login", json=credentials).status_code == 200
    assert client.get("users").status_code == 403
    assert client.get("contracts").status_code == 200
    assert client.post("policies", json={}).status_code == 403
    if role == "READ_ONLY":
        assert client.post("contracts", json={"name": "No"}).status_code == 403
        assert (
            client.post(
                "findings/" + u["id"] + "/review", json={"status": "ACCEPTED"}
            ).status_code
            == 403
        )
    token = client.cookies.get("arce")
    client.cookies.clear()
    client.cookies.set("arce", admin)
    assert (
        client.put(
            "users/" + u["id"], json=dict(role=role, is_active=False)
        ).status_code
        == 200
    )
    client.cookies.set("arce", token)
    assert client.get("contracts").status_code == 401
    assert client.post("auth/login", json=credentials).status_code == 401


def test_expired_session(client):
    from datetime import timedelta

    from app.db import LoginSession, now

    for db in app.dependency_overrides[session]():
        db.scalar(select(LoginSession)).expires = now() - timedelta(minutes=1)
        db.commit()
    assert client.get("auth/me").status_code == 401
    assert client.get("overview").status_code == 401
