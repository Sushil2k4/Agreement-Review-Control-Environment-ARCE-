import pytest

from app.main import app, session
from app.seed import seed


@pytest.fixture
def issues(client):
    for db in app.dependency_overrides[session]():
        seed(db)
    return client.get("findings?category=Termination").json()["items"][0]


@pytest.mark.parametrize("status", ["REJECTED", "OVERRIDDEN"])
def test_reason(client, issues, status):
    url = "findings/" + issues["id"] + "/review"
    assert (
        client.post(
            url, json=dict(actor="A", status=status, justification="  ")
        ).status_code
        == 422
    )
    assert (
        client.post(
            url, json=dict(actor="A", status=status, justification="Verified exception")
        ).status_code
        == 200
    )


def test_history(client, issues):
    id = issues["contract_id"]
    path = "contracts/" + id
    url = "findings/" + issues["id"] + "/review"
    body = dict(actor="Reviewer", status="IN_REVIEW")
    assert client.post(url, json=body).status_code == 200
    assert client.post(url, json=body).status_code == 409
    assert client.post(url, json=dict(actor=" ", status="ACCEPTED")).status_code == 422
    for f in client.get("findings?contract_id=" + id).json()["items"]:
        assert (
            client.post(
                "findings/" + f["id"] + "/review",
                json=dict(actor="Reviewer", status="ACCEPTED"),
            ).status_code
            == 200
        )
    assert client.get(path).json()["status"] == "REVIEWED"
    assert client.get("findings?status=OPEN&contract_id=" + id).json()["total"] == 0
    assert client.post(url, json=body).status_code == 409
    events = client.get(path + "/audit").json()["items"]
    assert (
        len(events) == client.get(path).json()["finding_count"] + 2
        and events[1]["previous"] == "PENDING"
        and events[1]["current"] == "IN_REVIEW"
    )
    assert events[-1]["actor"] == "Reviewer"
    assert client.get("overview").json()["recent"][0]["id"] == id
