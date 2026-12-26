"""Run only in an isolated, migrated copy of the workspace."""

import os
from concurrent.futures import ThreadPoolExecutor
from uuid import uuid4

import pymupdf
from fastapi.testclient import TestClient

from app.main import app

assert os.environ["DATABASE_URL"].endswith("/arce_rehearsal")
with TestClient(app, headers={"X-ARCE": "1"}) as client:
    base = "/api/v1/"
    assert (
        client.post(
            base + "auth/login",
            json=dict(email="admin@arce.test", password=os.environ["DEMO_PASSWORD"]),
        ).status_code
        == 200
    )
    before = client.get(base + "audit/verify").json()
    print("Initial verification", before)
    assert before["valid"]
    path = (
        base
        + "contracts/"
        + client.post(base + "contracts", json={"name": "Concurrent test"}).json()["id"]
    )
    assert (
        client.post(
            path + "/documents", files={"file": ("test.txt", str(uuid4()).encode())}
        ).status_code
        == 201
    )
    assert client.post(path + "/analyze").status_code == 200
    rows = client.get(base + "findings?contract_id=" + path.split("/")[-1]).json()[
        "items"
    ]

    second = (
        base
        + "contracts/"
        + client.post(base + "contracts", json={"name": "PDF race"}).json()["id"]
    )
    pdf = pymupdf.open()
    pdf.new_page().insert_text((50, 50), str(uuid4()))
    assert (
        client.post(
            second + "/documents",
            files={"file": ("test.pdf", pdf.tobytes(), "application/pdf")},
        ).status_code
        == 201
    )
    assert client.post(second + "/analyze").status_code == 200
    other = client.get(base + "findings?contract_id=" + second.split("/")[-1]).json()[
        "items"
    ][0]

    def decide(f):
        return client.post(
            base + "findings/" + f["id"] + "/review", json={"status": "ACCEPTED"}
        ).status_code

    with ThreadPoolExecutor(4) as pool:
        results = list(pool.map(decide, [rows[0], rows[0], rows[1], other]))
    assert sorted(results) == [200, 200, 200, 409], results
    after = client.get(base + "audit/verify").json()
    assert after["valid"] and after["checked"] == before["checked"] + 5
    print("Concurrent decisions", results, after)
