from app.main import app, session
from app.seed import seed


def test_preserve(client):
    for db in app.dependency_overrides[session]():
        seed(db)
    c = client.get("contracts?q=Cedar").json()["items"][0]
    path = "contracts/" + c["id"]
    old = client.get("findings?contract_id=" + c["id"]).json()["items"]
    url = path + "/versions?base=1"

    def post(text):
        return client.post(url, files={"file": ("new.txt", text)})

    assert post(b"").status_code == 422
    assert client.get(path + "/versions").json()["total"] == 1
    assert post(b"Termination on 9 days written notice").status_code == 201
    versions = client.get(path + "/versions").json()["items"]
    assert [v["number"] for v in versions] == [2, 1]
    assert versions[0]["files"][0]["uploader"] == "admin@arce.test"
    assert post(b"stale").status_code == 409
    assert (
        client.post(
            path + "/versions?base=2",
            files={"file": ("other.txt", b"Termination on 9 days written notice")},
        ).status_code
        == 409
    )
    assert client.get("findings?version_id=" + versions[1]["id"]).json()["items"] == old
    assert (
        client.post(
            "findings/" + old[0]["id"] + "/review", json=dict(status="ACCEPTED")
        ).status_code
        == 409
    )
    assert client.get(path).json()["revision"] == 2
    assert client.get(path + "/clauses").json()["total"] == 1
    assert (
        client.get(path + "/clauses?version_id=" + versions[1]["id"]).json()["total"]
        > 1
    )
