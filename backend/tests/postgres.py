"""Run only in an isolated, migrated copy of the workspace."""

import os
from concurrent.futures import ThreadPoolExecutor
from uuid import uuid4

import pymupdf
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db import User, engine
from app.identity import Identity, authenticate
from app.main import app

assert os.environ["DATABASE_URL"].endswith("/arce_rehearsal")
subject = "user_rehearsal"
with Session(engine) as db:
    if not db.scalar(select(User).where(User.clerk_user_id == subject)):
        db.add(
            User(
                email="rehearsal@arce.test",
                clerk_user_id=subject,
                role="ADMIN",
                full_name="Test",
            )
        )
        db.commit()
app.dependency_overrides[authenticate] = lambda: Identity(
    subject, "rehearsal@arce.test", "Test"
)
with TestClient(app) as client:
    base = "/api/v1/"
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

    import resource
    import statistics
    import time

    paths = [
        base + "contracts",
        path,
        base + "findings",
        base + "contracts?q=Concurrent",
        path + "/audit",
    ]

    def timed(i):
        start = time.perf_counter()
        result = client.get(paths[i % len(paths)])
        assert result.status_code == 200
        return (time.perf_counter() - start) * 1000

    for workers in (1, 2, 4, 4):
        start = time.perf_counter()
        cpu = time.process_time()
        with ThreadPoolExecutor(workers) as pool:
            times = sorted(pool.map(timed, range(150)))
        elapsed = time.perf_counter() - start
        print(
            workers,
            round(150 / elapsed, 1),
            round(statistics.median(times), 1),
            round(times[142], 1),
            round(100 * (time.process_time() - cpu) / elapsed),
            resource.getrusage(resource.RUSAGE_SELF).ru_maxrss,
            engine.pool.checkedout(),
        )
        assert engine.pool.checkedout() == 0
