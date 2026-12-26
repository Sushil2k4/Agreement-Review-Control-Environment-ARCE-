import os

os.environ.update(
    DATABASE_URL="sqlite://", LLM_API_KEY="", SESSION_KEY="a" * 48, COOKIE_SECURE="0"
)
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from app.auth import hasher
from app.boundary import buckets
from app.db import Base, Chain, User, session
from app.main import app

TEST_PASSWORD = "Fixture only passphrase"
HASH = hasher.hash(TEST_PASSWORD)


@pytest.fixture
def client():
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
                    password_hash=HASH,
                )
            )
            db.commit()
        c.headers["X-ARCE"] = "1"
        assert (
            c.post(
                "auth/login", json=dict(email="admin@arce.test", password=TEST_PASSWORD)
            ).status_code
            == 200
        )
        yield c
    app.dependency_overrides.clear()
    engine.dispose()


@pytest.fixture
def path(client):
    return "contracts/" + client.post("contracts", json={"name": "Test"}).json()["id"]
