import os

os.environ.update(DATABASE_URL="sqlite://", LLM_API_KEY="")
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from app.db import Base, session
from app.main import app


@pytest.fixture
def client():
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
        yield c
    app.dependency_overrides.clear()
    engine.dispose()


@pytest.fixture
def path(client):
    return "contracts/" + client.post("contracts", json={"name": "Test"}).json()["id"]
