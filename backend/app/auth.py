"""ARCE authorization. Never derive internal roles from external claims."""

from typing import Annotated, Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db import User, session
from app.identity import SUBJECT, Identity, authenticate, directory
from app.schemas import Record

router = APIRouter(prefix="/api/v1")
DB = Annotated[Session, Depends(session)]
Role = Literal["ADMIN", "REVIEWER", "READ_ONLY"]


class Profile(Record):
    email: str
    full_name: str
    role: Role
    is_active: bool
    clerk_user_id: str | None


class Access(BaseModel):
    model_config = ConfigDict(extra="forbid")
    is_active: bool
    role: Role


class Link(BaseModel):
    model_config = ConfigDict(extra="forbid")
    clerk_user_id: str = Field(pattern="^" + SUBJECT + "$")
    internal_id: UUID | None = None


def current(identity: Annotated[Identity, Depends(authenticate)], db: DB) -> User:
    user = db.scalar(select(User).where(User.clerk_user_id == identity.subject))
    if not user or not user.is_active:
        raise HTTPException(403, "Workspace membership required")
    return user


Member = Annotated[User, Depends(current)]


def workspace(user: Member) -> User:
    # All three active roles share this deployment's agreement collection.
    if user.role not in ("ADMIN", "REVIEWER", "READ_ONLY"):
        raise HTTPException(403, "Membership denied")
    return user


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


@router.get("/auth/me")
def me(user: Member) -> Profile:
    return Profile.model_validate(user)


@router.get("/users")
def users(actor: Admin, db: DB) -> list[Profile]:
    return [
        Profile.model_validate(u) for u in db.scalars(select(User).order_by(User.email))
    ]


def bind(db: Session, body: Link, *, bootstrap: bool = False) -> User:
    try:
        identity = directory(body.clerk_user_id)
    except HTTPException as error:
        if error.status_code == 401:
            raise HTTPException(422, "Clerk account unavailable") from None
        raise
    if db.scalar(select(User.id).where(User.clerk_user_id == identity.subject)):
        raise HTTPException(409, "Already linked")
    if body.internal_id:
        u = db.get(User, body.internal_id, with_for_update=True)
        if not u or not u.is_active or u.clerk_user_id:
            raise HTTPException(409, "Membership unavailable")
        if (u.role == "ADMIN") != bootstrap:
            raise HTTPException(403, "Invalid link target")
    else:
        u = User(role="ADMIN" if bootstrap else "READ_ONLY")
    if db.scalar(
        select(User.id).where(User.email == identity.email, User.id != body.internal_id)
    ):
        raise HTTPException(409, "Contact already assigned. Check the internal UUID.")
    u.clerk_user_id = identity.subject
    u.email = identity.email
    u.full_name = identity.name
    db.add(u)
    db.flush()
    return u


@router.post("/users", status_code=201)
def admit(actor: Admin, body: Link, db: DB) -> Profile:
    u = bind(db, body)
    db.commit()
    return Profile.model_validate(u)


@router.put("/users/{id}")
def access(actor: Admin, id: UUID, body: Access, db: DB) -> Profile:
    if id == actor.id:
        raise HTTPException(409, "Cannot change your own access")
    u = db.get(User, id, with_for_update=True)
    if not u:
        raise HTTPException(404, "User not found")
    if not u.clerk_user_id and body.role != u.role:
        raise HTTPException(409, "Link the identity first")
    u.is_active, u.role = body.is_active, body.role
    db.commit()
    return Profile.model_validate(u)
