from app.main import app, session
from app.seed import seed


def test_analyze_and_freeze(client, path):
    for db in app.dependency_overrides[session]():
        seed(db)
    assert client.post(path + "/analyze").status_code == 409
    for name, text in [
        ("one.txt", b"1. Termination on 12 days written notice"),
        ("two.txt", b"2. Audit rights"),
    ]:
        assert (
            client.post(path + "/documents", files={"file": (name, text)}).status_code
            == 201
        )
    result = client.post(path + "/analyze").json()
    assert len(result["documents"]) == 2 and result["finding_count"] == 4
    assert (
        client.post(
            path + "/documents", files={"file": ("three.txt", b"test")}
        ).status_code
        == 409
    )
    assert client.post(path + "/analyze").status_code == 409
    data = client.get(
        "findings?contract_id=" + result["id"] + "&category=Termination"
    ).json()["items"][0]
    assert data["observed"] == "1. Termination on 12 days written notice"
    assert data["method"] == "RULE"
    assert "/api/v1/findings/{finding_id}/review" in app.openapi()["paths"]


def test_create_policy(client):
    rule = dict(
        code="POL-SAMPLE-001",
        name="Payment",
        description="Illustration",
        requirement="Include invoicing",
        severity="Low",
        kind="presence",
        category="Payment Terms",
    )
    assert client.post("policies", json=rule).status_code == 201
    assert client.post("policies", json=rule).status_code == 409
    assert client.post("policies", json={**rule, "threshold": 10}).status_code == 422
    assert client.post("contracts", json={"name": "a\x00b"}).status_code == 422
