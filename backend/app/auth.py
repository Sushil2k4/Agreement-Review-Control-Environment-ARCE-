import hmac
import os
import secrets
from datetime import timedelta
from typing import Annotated, Literal
from uuid import UUID

from argon2 import PasswordHasher
from argon2.exceptions import VerificationError
from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import BaseModel, ConfigDict, Field, SecretStr, field_validator
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.db import LoginSession, User, now, session
from app.schemas import Record

router = APIRouter(prefix="/api/v1")
DB = Annotated[Session, Depends(session)]
Role = Literal["ADMIN", "REVIEWER", "READ_ONLY"]
hasher = PasswordHasher()
dummy = hasher.hash(secrets.token_hex())
key = os.environ["SESSION_KEY"].encode()
if len(key) < 32:
    raise RuntimeError("SESSION_KEY requires 32 bytes")
secure = os.getenv("COOKIE_SECURE", "1") != "0"
cookie = "__Host-arce" if secure else "arce"
ttl = 1800


class Login(BaseModel):
    model_config = ConfigDict(extra="forbid")
    email: str = Field(max_length=254)
    password: SecretStr = Field(min_length=1, max_length=256)

    @field_validator("email")
    @classmethod
    def normalize(cls, v: str) -> str:
        import re

        v = v.strip().lower()
        if not re.fullmatch(r"[a-z0-9._+-]+@[a-z0-9.-]+\.[a-z]{2,}", v):
            raise ValueError("Invalid email")
        return v


class NewUser(Login):
    full_name: str = Field(min_length=1, max_length=120, pattern=r"\S")
    role: Role
    password: SecretStr = Field(min_length=14, max_length=256)


class Profile(Record):
    email: str
    full_name: str
    role: Role
    is_active: bool


class Access(BaseModel):
    is_active: bool
    role: Role


def csrf(request: Request) -> None:
    if request.method not in ("GET", "HEAD") and (
        request.headers.get("X-ARCE") != "1"
        or request.headers.get("sec-fetch-site", "same-origin")
        not in ("same-origin", "none")
    ):
        raise HTTPException(403, "Same-origin request required")


def fingerprint(raw: str) -> str:
    return hmac.digest(key, raw.encode(), "sha256").hex()


def current(request: Request, db: DB) -> User:
    raw = request.cookies.get(cookie)
    if not raw:
        raise HTTPException(401, "Sign in required")
    user = db.scalar(
        select(User)
        .join(LoginSession)
        .where(
            LoginSession.fingerprint == fingerprint(raw),
            LoginSession.expires > now(),
            User.is_active,
        )
    )
    if not user:
        raise HTTPException(401, "Session expired")
    csrf(request)
    return user


Member = Annotated[User, Depends(current)]


def writer(user: Member) -> User:
    if user.role not in ("ADMIN", "REVIEWER"):
        raise HTTPException(403, "Reviewer required")
    return user


def admin(user: Member) -> User:
    if user.role != "ADMIN":
        raise HTTPException(403, "Administrator required")
    return user


Writer = Annotated[User, Depends(writer)]
Admin = Annotated[User, Depends(admin)]


@router.post("/auth/login")
def login(body: Login, request: Request, response: Response, db: DB) -> Profile:
    csrf(request)
    user = db.scalar(select(User).where(User.email == body.email))
    try:
        valid = hasher.verify(
            user.password_hash if user else dummy, body.password.get_secret_value()
        )
    except VerificationError:
        valid = False
    if not valid or not user or not user.is_active:
        raise HTTPException(401, "Invalid credentials")
    raw = secrets.token_urlsafe(32)
    db.execute(
        delete(LoginSession).where(
            (LoginSession.expires <= now())
            | (LoginSession.fingerprint == fingerprint(request.cookies.get(cookie, "")))
        )
    )
    db.add(
        LoginSession(
            user_id=user.id,
            fingerprint=fingerprint(raw),
            expires=now() + timedelta(seconds=ttl),
        )
    )
    db.commit()
    response.set_cookie(
        cookie,
        raw,
        max_age=ttl,
        httponly=True,
        secure=secure,
        samesite="strict",
        path="/",
    )
    return Profile.model_validate(user)


@router.get("/auth/me")
def me(user: Member) -> Profile:
    return Profile.model_validate(user)


@router.post("/auth/logout")
def logout(
    user: Member, request: Request, response: Response, db: DB
) -> dict[str, bool]:
    db.execute(
        delete(LoginSession).where(
            LoginSession.fingerprint == fingerprint(request.cookies[cookie])
        )
    )
    db.commit()
    response.delete_cookie(cookie, secure=secure, httponly=True, samesite="strict")
    return {"ok": True}


@router.get("/users")
def users(actor: Admin, db: DB) -> list[Profile]:
    return [
        Profile.model_validate(u) for u in db.scalars(select(User).order_by(User.email))
    ]


@router.post("/users", status_code=201)
def create_user(actor: Admin, body: NewUser, db: DB) -> Profile:
    if "\x00" in body.full_name:
        raise HTTPException(422, "Invalid name")
    u = User(
        email=body.email,
        full_name=body.full_name.strip(),
        role=body.role,
        password_hash=hasher.hash(body.password.get_secret_value()),
    )
    db.add(u)
    db.commit()
    return Profile.model_validate(u)


@router.put("/users/{id}")
def access(actor: Admin, id: UUID, body: Access, db: DB) -> Profile:
    if id == actor.id:
        raise HTTPException(409, "Cannot change your own access")
    u = db.get(User, id, with_for_update=True)
    if not u:
        raise HTTPException(404, "User not found")
    u.is_active, u.role = body.is_active, body.role
    db.execute(delete(LoginSession).where(LoginSession.user_id == id))
    db.commit()
    return Profile.model_validate(u)


def demo_users(db: Session) -> None:
    password = os.getenv("DEMO_PASSWORD")
    if not password or db.scalar(select(User.id).limit(1)):
        return
    if len(password) < 14:
        raise RuntimeError("Demo password too short")
    for name, role in [
        ("admin", "ADMIN"),
        ("reviewer", "REVIEWER"),
        ("reader", "READ_ONLY"),
    ]:
        db.add(
            User(
                email=name + "@arce.test",
                role=role,
                full_name="Demo " + name,
                password_hash=hasher.hash(password),
            )
        )
    db.commit()
