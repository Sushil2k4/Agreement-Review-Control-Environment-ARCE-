"""Expected results for synthetic current-version termination controls."""

import pytest
from sqlalchemy import select

from app.db import Document, Version, session
from app.main import app

MANIFEST = [
    (
        "Mutual NDA",
        "Confidentiality",
        "Both parties must safeguard proprietary research for three years.",
        10,
        True,
    ),
    (
        "Managed service agreement",
        "Services",
        "Birch shall maintain the incident register and quarterly recovery exercises.",
        30,
        False,
    ),
    (
        "Vendor agreement",
        "Payment Terms",
        "Undisputed invoices are payable within 21 days after delivery.",
        7,
        True,
    ),
    (
        "Software licence",
        "Intellectual Property",
        "The licensee may install five copies for internal business use.",
        60,
        False,
    ),
    (
        "Data processing agreement",
        "Data Protection",
        "The processor must delete personal data at the written direction of the controller.",
        14,
        True,
    ),
]


@pytest.mark.parametrize("name,heading,body,days,flag", MANIFEST)
def test_manifest(client, name, heading, body, days, flag):
    from app.seed import seed

    for db in app.dependency_overrides[session]():
        seed(db)
    cid = client.post("contracts", json={"name": name}).json()["id"]
    path = "contracts/" + cid
    source = f"""{name}
Parties: Birch Analytics and Oak Research
Effective date: 2026-02-01
Expiration date: 2027-01-31

1. {heading}
{body}

2. Termination
Either party may terminate for convenience on {days} calendar days' written notice.

3. Governing law: Delaware"""
    assert (
        client.post(
            path + "/documents",
            files={"file": ("source.txt", source.encode(), "text/plain")},
        ).status_code
        == 201
    )
    assert client.post(path + "/analyze").status_code == 200
    rows = client.get(path + "/clauses").json()["items"]
    assert any(body in x["original"] for x in rows)
    hits = [
        f
        for f in client.get("findings?contract_id=" + cid).json()["items"]
        if f["description"] == "Notice period below minimum"
    ]
    assert len(hits) == int(flag)
    for hit in hits:
        clause = next(x for x in rows if x["id"] == hit["clause_id"])
        assert hit["observed"] in source and str(days) in clause["original"]


@pytest.mark.parametrize(
    "filename,content,mime",
    [
        ("empty.txt", b"", "text/plain"),
        ("corrupt.pdf", b"%PDF-1.7 broken", "application/pdf"),
        ("bad.exe", b"abc", "application/octet-stream"),
        ("zero.txt", b"\x00", "text/plain"),
        ("oversize.txt", b"x" * (5 * 1024 * 1024 + 1), "text/plain"),
    ],
    ids=["empty", "corrupt", "unsupported", "null", "oversize"],
)
def test_no_orphans(client, path, filename, content, mime):
    response = client.post(
        path + "/documents", files={"file": (filename, content, mime)}
    )
    assert response.status_code in (413, 415, 422)
    for db in app.dependency_overrides[session]():
        assert not list(db.scalars(select(Document)))
        assert not list(db.scalars(select(Version)))


def test_membership_rollback(client, monkeypatch):
    def fail(*args):
        raise RuntimeError("storage failure")

    monkeypatch.setattr("app.services.audit.digest", fail)
    response = client.post("users", json={"clerk_user_id": "user_rollback"})
    assert response.status_code == 500
    assert len(client.get("users").json()) == 1
    assert client.get("audit/verify").json()["checked"] == 0


@pytest.mark.parametrize(
    "subject,role,denial",
    [
        ("", None, 401),
        ("user_outside", None, 403),
        ("user_disabled", "REVIEWER", 403),
        ("user_observer", "READ_ONLY", None),
        ("user_writer", "REVIEWER", None),
        ("user_admin", "ADMIN", None),
    ],
)
def test_permission_boundaries(client, subject, role, denial):
    from app.seed import seed

    for db in app.dependency_overrides[session]():
        seed(db)
    if role in ("REVIEWER", "READ_ONLY"):
        member = client.post("users", json={"clerk_user_id": subject}).json()
        assert (
            client.put(
                "users/" + member["id"], json={"role": role, "is_active": not denial}
            ).status_code
            == 200
        )
    f = client.get("findings").json()["items"][0]
    path = "contracts/" + f["contract_id"]
    clause = client.get(path + "/clauses").json()["items"][0]
    client.headers.pop("Authorization")
    if subject:
        client.headers["Authorization"] = "Bearer " + subject
    for url in [
        "auth/me",
        "overview",
        "contracts",
        path,
        path + "/clauses",
        path + "/versions",
        path + "/audit",
        "clauses/" + clause["id"],
        "findings",
        "findings/" + f["id"],
        "policies",
    ]:
        assert client.get(url).status_code == (denial or 200), url
    for url in ["users", "users/history", "audit/verify", "openapi.json"]:
        assert client.get(url).status_code == (
            denial or (200 if role == "ADMIN" else 403)
        ), url
    if role != "ADMIN":
        assert client.post(
            "users", json={"clerk_user_id": "user_uninvited"}
        ).status_code == (denial or 403)
    blocked = denial or (403 if role == "READ_ONLY" else None)
    assert client.post("contracts", json={"name": "Acceptance"}).status_code == (
        blocked or 201
    )
    assert client.post(
        "findings/" + f["id"] + "/review", json={"status": "ACCEPTED"}
    ).status_code == (blocked or 200)
    if blocked:
        assert client.post(path + "/analyze").status_code == blocked
        for route in ["/documents", "/versions?base=1"]:
            assert (
                client.post(
                    path + route, files={"file": ("new.txt", b"example", "text/plain")}
                ).status_code
                == blocked
            )


def test_file_boundaries(client, path):
    def send(name, data):
        return client.post(
            path + "/documents", files={"file": (name, data, "text/plain")}
        ).status_code

    assert send("x" * 252 + ".txt", b"Draft") == 422
    assert send("limit.txt", b"x" * (5 * 1024 * 1024 - 1)) == 422
    assert send("Accord café 01.txt", b"Notice") == 201
    assert send("Accord café 01.txt", b"Revised notice") == 201
    assert send("other.txt", b"Notice") == 409
    assert len(client.get(path).json()["documents"]) == 2


def test_revision_recovery(client, path):
    from app.rules import defaults

    for db in app.dependency_overrides[session]():
        db.add_all(defaults())
        db.commit()
    a = "1. Confidentiality\nConfidential information stays private."
    b = "2. Termination\nEither party may terminate on 15 calendar days' written notice."
    c = "3. Payment Terms\nInvoices fall due within twenty days."
    d = "4. Audit Rights\nInspect supplier records annually."
    original = "\n\n".join([a, b, c]).encode()
    assert (
        client.post(
            path + "/documents", files={"file": ("first.txt", original, "text/plain")}
        ).status_code
        == 201
    )
    assert client.post(path + "/analyze").status_code == 200

    def replace(data):
        return client.post(
            path + "/versions?base=1",
            files={"file": ("update.txt", data, "text/plain")},
        )

    assert replace(original).status_code == 409
    assert replace(b"").status_code == 422
    assert client.get(path + "/versions").json()["total"] == 1
    revised = "\n\n".join([b.replace("15", "45"), a, d]).encode()
    assert replace(revised).status_code == 201
    assert replace(revised + b" revised").status_code == 409
    outcomes = {
        item["outcome"]
        for item in client.get(path + "/versions/2/compare").json()["changes"]
    }
    assert outcomes == {"UNCHANGED", "MODIFIED", "ADDED", "REMOVED"}
    assert client.get(path + "/versions").json()["total"] == 2
