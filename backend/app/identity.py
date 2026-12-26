"""Clerk authenticates. Workspace membership is evaluated separately."""

import os
import re
import time
from dataclasses import dataclass
from functools import lru_cache
from urllib.parse import urlsplit

import httpx
from clerk_backend_api import Clerk
from clerk_backend_api.security.types import AuthenticateRequestOptions
from fastapi import HTTPException, Request

SUBJECT = r"user_[A-Za-z0-9]{1,128}"
INVALID = "Invalid or expired session"


@dataclass(frozen=True)
class Identity:
    subject: str
    email: str
    name: str


def origin(value: str) -> bool:
    try:
        url = urlsplit(value)
        return bool(
            url.hostname
            and not url.username
            and not url.password
            and not url.path
            and not url.query
            and not url.fragment
            and "*" not in value
            and (
                url.scheme == "https"
                or (url.scheme == "http" and url.hostname in {"localhost", "127.0.0.1"})
            )
        )
    except ValueError:
        return False


@lru_cache(maxsize=1)
def client() -> Clerk:
    secret = os.getenv("CLERK_SECRET_KEY")
    if not secret:
        raise HTTPException(503, "Clerk is not configured")
    return Clerk(bearer_auth=secret, timeout_ms=5000, retry_config=None)


def remote_error(exc: Exception) -> HTTPException:
    if getattr(exc, "status_code", None) in (404, 410):
        return HTTPException(401, INVALID)
    return HTTPException(503, "Identity service unavailable")


def directory(subject: str) -> Identity:
    if not re.fullmatch(SUBJECT, subject):
        raise HTTPException(422, "Invalid Clerk user ID")
    sdk = client()
    try:
        user = sdk.users.get(user_id=subject)
    except Exception as exc:
        raise remote_error(exc) from None
    if (
        not user
        or user.id != subject
        or user.banned
        or user.locked
        or getattr(user, "deleted", False)
    ):
        raise HTTPException(401, INVALID)
    primary = next(
        (a for a in user.email_addresses if a.id == user.primary_email_address_id), None
    )
    if (
        not primary
        or not primary.verification
        or primary.verification.status != "verified"
        or not primary.email_address.strip()
    ):
        raise HTTPException(403, "Verified primary email required")
    email = primary.email_address.strip().lower()
    return Identity(
        subject,
        email,
        " ".join(filter(None, [user.first_name, user.last_name])) or email,
    )


def authenticate(request: Request) -> Identity:
    headers = request.headers.getlist("Authorization")
    if (
        len(headers) != 1
        or len(headers[0]) > 16384
        or not re.fullmatch(
            r"Bearer [A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+", headers[0], re.I
        )
    ):
        raise HTTPException(
            401, "Bearer session required", headers={"WWW-Authenticate": "Bearer"}
        )
    issuer = os.getenv("CLERK_ISSUER", "").rstrip("/")
    key = os.getenv("CLERK_JWT_KEY", "").replace("\\n", "\n").strip()
    parties = [p.strip() for p in os.getenv("CLERK_AUTHORIZED_PARTIES", "").split(",")]
    if (
        not issuer.startswith("https://")
        or not origin(issuer)
        or not key.startswith("-----BEGIN PUBLIC KEY-----")
        or not all(map(origin, parties))
    ):
        raise HTTPException(503, "Clerk is not configured")
    browser = request.headers.get("origin")
    if browser and browser not in parties:
        raise HTTPException(403, "Origin not allowed")
    sdk = client()
    # Construct a bearer-only request so SDK cookie fallback is impossible.
    req = httpx.Request(
        "GET", issuer, headers={"Authorization": "Bearer " + headers[0].split()[1]}
    )
    options = AuthenticateRequestOptions(
        jwt_key=key,
        authorized_parties=parties,
        accepts_token=["session_token"],
        # Allow small issuer clock differences on issuance, but never extend expiry.
        clock_skew_in_ms=5000,
    )
    try:
        state = sdk.authenticate_request(req, options)
    except Exception:
        raise HTTPException(401, INVALID) from None
    if not state.is_signed_in or not state.payload:
        raise HTTPException(401, INVALID)
    claims = state.payload
    if (
        type(claims.get("exp")) is not int
        or claims["exp"] <= time.time()
        or claims.get("iss") != issuer
        or claims.get("azp") not in parties
        or (browser and browser != claims["azp"])
        or claims.get("sts", "active") != "active"
    ):
        raise HTTPException(401, INVALID)
    subject, sid = claims.get("sub"), claims.get("sid")
    if (
        not isinstance(subject, str)
        or not re.fullmatch(SUBJECT, subject)
        or not isinstance(sid, str)
        or not re.fullmatch(r"sess_[a-zA-Z0-9]{1,128}", sid)
    ):
        raise HTTPException(401, INVALID)
    try:
        live = sdk.sessions.get(session_id=sid)
    except Exception as exc:
        raise remote_error(exc) from None
    if (
        not live
        or live.id != sid
        or live.user_id != subject
        or live.status != "active"
        or live.expire_at <= time.time() * 1000
    ):
        raise HTTPException(401, INVALID)
    return directory(subject)
