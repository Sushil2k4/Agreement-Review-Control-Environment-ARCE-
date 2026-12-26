from sqlalchemy.exc import OperationalError
from sqlalchemy.orm import Session

from app.boundary import buckets


def test_mime(client, path):
    response = client.post(
        path + "/documents", files={"file": ("test.txt", b"plain", "application/pdf")}
    )
    assert response.status_code == 415
    assert response.headers["x-request-id"]
    assert client.post("contracts", json={"name": "a" * 70000}).status_code == 413


def test_limit(client):
    for _ in range(12):
        client.post("auth/login", json={})
    assert client.post("auth/login", json={}).status_code == 429
    buckets.clear()


def test_readiness(client, monkeypatch):
    def failure(*a, **kw):
        raise OperationalError("secret token", {}, Exception("private"))

    monkeypatch.setattr(Session, "execute", failure)
    response = client.get("ready")
    assert response.status_code == 503 and "secret" not in response.text
    assert client.get("health").status_code == 200
