import os

os.environ.update(DATABASE_URL="sqlite://", LLM_API_KEY="")
import pytest
from fastapi import HTTPException, Request
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from app.boundary import buckets
from app.db import Base, Chain, User, session
from app.identity import Identity, authenticate
from app.main import app


def fixture_identity(request: Request) -> Identity:
    subject = request.headers.get("Authorization", "").removeprefix("Bearer ")
    if not subject:
        raise HTTPException(401, "Missing token")
    return account(subject)


def account(subject: str) -> Identity:
    return Identity(subject, subject.removeprefix("user_") + "@arce.test", subject)


@pytest.fixture
def client(monkeypatch):
    app.dependency_overrides[authenticate] = fixture_identity
    monkeypatch.setattr("app.auth.directory", account)
    buckets.clear()
    engine = create_engine(
        "sqlite://", poolclass=StaticPool, connect_args={"check_same_thread": False}
    )
    event.listen(
        engine, "connect", lambda conn, _: conn.execute("PRAGMA foreign_keys=ON")
    )
    Base.metadata.create_all(engine)

    def override():
        with Session(engine, expire_on_commit=False) as db:
            yield db

    app.dependency_overrides[session] = override
    with TestClient(app, base_url="http://test/api/v1/") as c:
        with Session(engine) as db:
            db.add(Chain(id=1, number=0, digest="0" * 64))
            db.add(
                User(
                    email="admin@arce.test",
                    role="ADMIN",
                    full_name="Demo",
                    clerk_user_id="user_admin",
                )
            )
            db.commit()
        c.headers["Authorization"] = "Bearer user_admin"
        yield c
    app.dependency_overrides.clear()
    engine.dispose()


@pytest.fixture
def path(client):
    return "contracts/" + client.post("contracts", json={"name": "Test"}).json()["id"]
