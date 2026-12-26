import pytest

from app.db import Clause, Contract
from app.main import app, session
from app.rules import check, defaults
from app.seed import seed


@pytest.mark.parametrize(
    "index,text,count",
    [
        (0, "30 days written notice", 0),
        (0, "20 days written notice", 1),
        (1, "cap usd 100", 1),
        (1, "cap usd 1,000,000", 0),
        (2, "governing law:", 1),
        (3, "audit rights", 0),
        (5, "confidential", 0),
    ],
)
def test_threshold(index, text, count):
    p = defaults()[index]
    assert (
        len(
            check(
                p,
                Contract(),
                [Clause(category=p.category, normalized=text, original=text)],
            )
        )
        == count
    )
    assert check(p, Contract(), [])[0].clause_id is None


def test_demo(client):
    for db in app.dependency_overrides[session]():
        seed(db)
        seed(db)
    rows = client.get("contracts").json()["items"]
    assert sorted(x["finding_count"] for x in rows) == [0, 3, 4]
    for row in rows:
        path = "contracts/" + row["id"]
        assert client.post(path + "/analyze").status_code == 409
        sources = {
            r["id"]: r["original"]
            for r in client.get(path + "/clauses").json()["items"]
        }
        for f in client.get("findings?contract_id=" + row["id"]).json()["items"]:
            assert sources.get(f["clause_id"]) == f["observed"]
            assert client.get("findings/" + f["id"]).json() == f
    p = client.get("policies").json()["items"][0]
    body = {k: v for k, v in p.items() if k not in ("id", "created_at")}
    assert client.put("policies/" + p["id"], json=body).json()["version"] == 2
    assert client.put("policies/" + p["id"], json=body).status_code == 409


def test_dashboard(client):
    for db in app.dependency_overrides[session]():
        seed(db)
    stats = client.get("overview").json()
    assert [stats[k] for k in ("agreements", "awaiting", "open", "high")] == [
        3,
        2,
        7,
        5,
    ]
