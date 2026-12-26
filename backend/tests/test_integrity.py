import pytest
from sqlalchemy import select

from app.db import Event, session
from app.main import app
from app.seed import seed


@pytest.mark.parametrize(
    "change,index",
    [("content", 2), ("delete", 2), ("tail", 3), ("reorder", 1), ("link", 2)],
)
def test_corruption(client, change, index):
    for db in app.dependency_overrides[session]():
        seed(db)
        events = list(db.scalars(select(Event).order_by(Event.sequence)))
        assert len(events) == 3 and events[0].event_hash == events[1].previous_hash
        assert client.get("audit/verify").json()["valid"]
        if change == "delete":
            db.delete(events[1])
        if change == "tail":
            db.delete(events[-1])
        if change == "content":
            events[1].actor = "changed"
        if change == "reorder":
            events[0].sequence = 4
        if change == "link":
            events[1].previous_hash = "f" * 64
        db.commit()
    result = client.get("audit/verify").json()
    assert not result["valid"] and result["first_invalid"] == index


def test_atomic(client, monkeypatch):
    for db in app.dependency_overrides[session]():
        seed(db)
    f = client.get("findings").json()["items"][0]

    def fail(*args):
        raise RuntimeError("Audit unavailable")

    monkeypatch.setattr("app.services.audit.digest", fail)
    assert (
        client.post(
            "findings/" + f["id"] + "/review", json={"status": "ACCEPTED"}
        ).status_code
        == 500
    )
    assert client.get("findings/" + f["id"]).json()["status"] == "PENDING"
    assert client.get("audit/verify").json()["checked"] == 3


def test_lifecycle(client):
    for db in app.dependency_overrides[session]():
        seed(db)
    credentials = dict(email="tester@arce.test", password="Fixture member password")
    user = client.post(
        "users", json=dict(**credentials, role="REVIEWER", full_name="Test")
    ).json()
    assert client.post("auth/login", json=credentials).status_code == 200
    path = "contracts/" + client.post("contracts", json={"name": "Cloud"}).json()["id"]
    doc = b"Termination on 7 days written notice"
    assert (
        client.post(
            path + "/documents", files={"file": ("source.txt", doc)}
        ).status_code
        == 201
    )
    assert client.post(path + "/analyze").status_code == 200
    query = "findings?category=Termination&contract_id=" + path.split("/")[1]
    first = client.get(query).json()["items"][0]
    assert first["observed"] == doc.decode()
    url = "findings/" + first["id"]
    assert (
        client.post(
            url + "/review",
            json={"status": "OVERRIDDEN", "justification": "Sample exception"},
        ).status_code
        == 200
    )
    assert client.get(path + "/audit").json()["items"][-1]["actor_id"] == user["id"]
    assert client.get("audit/verify").status_code == 403
    assert (
        client.post(
            path + "/versions?base=1",
            files={"file": ("updated.txt", doc.replace(b"7", b"9"))},
        ).status_code
        == 201
    )
    current = client.get(query).json()["items"][0]
    assert (
        current["status"] == "PENDING" and current["version_id"] != first["version_id"]
    )
    assert client.get(url).json()["status"] == "OVERRIDDEN"
    assert (
        client.post(
            "auth/login",
            json={"email": "admin@arce.test", "password": "Fixture only passphrase"},
        ).status_code
        == 200
    )
    assert client.get("audit/verify").json()["valid"]

    report = client.get(path + "/versions/2/compare").json()
    assert report["changes"][0]["outcome"] == "MODIFIED"
    assert report["affected"] and report["new"] and report["resolved"]
    assert any(x["status"] == "OVERRIDDEN" for x in report["previous"])
