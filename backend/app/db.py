import os
from datetime import datetime, timezone
from typing import Iterator
from uuid import UUID, uuid4

from sqlalchemy import (
    JSON,
    CheckConstraint,
    DateTime,
    ForeignKey,
    UniqueConstraint,
    create_engine,
    select,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import DeclarativeBase, Session
from sqlalchemy.orm import Mapped as M
from sqlalchemy.orm import mapped_column as col

engine = create_engine(os.environ["DATABASE_URL"], pool_pre_ping=True)


def session() -> Iterator[Session]:
    with Session(engine, expire_on_commit=False) as db:
        yield db


def now() -> datetime:
    return datetime.now(timezone.utc)


class Base(DeclarativeBase):
    id: M[UUID] = col(primary_key=True, default=uuid4)
    created_at: M[datetime] = col(DateTime(timezone=True), default=now, index=True)


class Contract(Base):
    __tablename__ = "contracts"
    revision: M[int] = col(default=1)
    name: M[str]
    title: M[str | None]
    parties: M[str | None]
    effective: M[str | None]
    expiration: M[str | None]
    law: M[str | None]
    status: M[str] = col(default="DRAFT", index=True)
    updated: M[datetime] = col(DateTime(timezone=True), default=now, onupdate=now)
    analysis: M[str] = col(default="Not run")


class Child:
    contract_id: M[UUID] = col(ForeignKey("contracts.id"), index=True)


class Version(Child, Base):
    __tablename__ = "document_versions"
    __table_args__ = (
        UniqueConstraint("contract_id", "number"),
        CheckConstraint("number>0"),
    )
    number: M[int]
    status: M[str] = col(default="DRAFT")
    snapshot: M[dict] = col(JSON, default=dict)


class Snapshot:
    version_id: M[UUID] = col(ForeignKey("document_versions.id"), index=True)


class Document(Snapshot, Child, Base):
    __tablename__ = "contract_documents"
    uploaded_by: M[UUID | None] = col(ForeignKey("users.id"))
    uploader: M[str | None]
    size: M[int | None]
    mime: M[str | None]
    storage_ref: M[UUID | None] = col(unique=True)
    content: M[bytes | None] = col(deferred=True)
    filename: M[str]
    digest: M[str] = col(unique=True)
    pages: M[list[str]] = col(JSON().with_variant(JSONB(), "postgresql"))


class Clause(Snapshot, Child, Base):
    __tablename__ = "clauses"
    document_id: M[UUID] = col(ForeignKey("contract_documents.id"), index=True)
    position: M[int]
    category: M[str] = col(index=True)
    original: M[str]
    normalized: M[str]
    section: M[str]
    page: M[int | None]
    confidence: M[float]
    uncertain: M[bool]


class Policy(Base):
    __tablename__ = "policy_rules"
    code: M[str] = col(unique=True)
    name: M[str]
    category: M[str]
    description: M[str]
    requirement: M[str]
    severity: M[str]
    active: M[bool] = col(default=True)
    version: M[int] = col(default=1)
    kind: M[str]
    threshold: M[int | None]


class Finding(Snapshot, Child, Base):
    __tablename__ = "findings"
    __table_args__ = (
        CheckConstraint(
            "status IN ('PENDING','IN_REVIEW','ACCEPTED','REJECTED','OVERRIDDEN')"
        ),
    )
    clause_id: M[UUID | None] = col(ForeignKey("clauses.id"), index=True)
    policy_id: M[UUID] = col(ForeignKey("policy_rules.id"), index=True)
    policy_ref: M[str]
    category: M[str] = col(index=True)
    severity: M[str] = col(index=True)
    description: M[str]
    expected: M[str]
    observed: M[str | None]
    evidence: M[str]
    method: M[str]
    status: M[str] = col(default="PENDING", index=True)


class Event(Base):
    contract_id: M[UUID | None] = col(ForeignKey("contracts.id"), index=True)
    member_id: M[UUID | None] = col(ForeignKey("users.id"))
    __table_args__ = (
        CheckConstraint(
            "(contract_id IS NULL) <> (member_id IS NULL)", name="event_scope"
        ),
    )
    sequence: M[int] = col(unique=True)
    version_id: M[UUID | None] = col(ForeignKey("document_versions.id"))
    previous_hash: M[str]
    event_hash: M[str]
    __tablename__ = "review_events"
    finding_id: M[UUID | None] = col(ForeignKey("findings.id"), index=True)
    action: M[str]
    previous: M[str | None]
    current: M[str]
    justification: M[str | None]
    actor: M[str]
    actor_id: M[UUID | None] = col(ForeignKey("users.id"))


class User(Base):
    __tablename__ = "users"
    __table_args__ = (CheckConstraint("role IN ('ADMIN','REVIEWER','READ_ONLY')"),)
    email: M[str] = col(unique=True)
    full_name: M[str]
    role: M[str]
    clerk_user_id: M[str | None] = col(unique=True, index=True)
    is_active: M[bool] = col(default=True)
    updated_at: M[datetime] = col(DateTime(timezone=True), default=now, onupdate=now)


def version(db: Session, c: Contract) -> Version:
    return db.scalars(
        select(Version).where(Version.contract_id == c.id, Version.number == c.revision)
    ).one()


def active_versions():
    return (
        select(Version.id)
        .join(Contract)
        .where(Version.number == Contract.revision)
        .correlate(None)
    )


class Chain(Base):
    __tablename__ = "audit_head"
    __table_args__ = (CheckConstraint("id=1"),)
    id: M[int] = col(primary_key=True, autoincrement=False)
    created_at = None
    number: M[int]
    digest: M[str]
