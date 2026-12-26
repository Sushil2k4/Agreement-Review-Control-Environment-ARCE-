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


def test_foreign_key_and_files(client, path):
    from hashlib import sha256
    from uuid import uuid4

    import pytest
    from sqlalchemy import select
    from sqlalchemy.exc import IntegrityError

    from app.db import Document, session
    from app.main import app

    data = b"Cloud services"
    doc = client.post(path + "/documents", files={"file": ("../demo.txt", data)}).json()
    assert "content" not in doc and doc["filename"] == "demo.txt"
    for db in app.dependency_overrides[session]():
        row = db.scalar(select(Document))
        assert row.content == data and row.digest == sha256(data).hexdigest()
        row.version_id = uuid4()
        with pytest.raises(IntegrityError):
            db.commit()
        db.rollback()
        assert str(row.version_id) == doc["version_id"]


def test_no_embedded_files(client, path):
    import pymupdf

    pdf = pymupdf.open()
    pdf.new_page().insert_text((50, 50), "Example")
    pdf.embfile_add("extra.txt", b"Sample")
    assert (
        client.post(
            path + "/documents",
            files={"file": ("embedded.pdf", pdf.tobytes(), "application/pdf")},
        ).status_code
        == 422
    )
    assert client.get(path).json()["documents"] == []
