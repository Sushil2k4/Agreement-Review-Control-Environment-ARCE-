from uuid import uuid4

import pymupdf
import pytest


@pytest.mark.parametrize(
    "name,data,code",
    [
        ("x.pdf", b"%PDF-bad", 422),
        ("x.exe", b"a", 415),
        ("x.txt", b" ", 422),
        ("x.txt", b"\xff", 422),
        ("x.txt", b"oversize", 413),
    ],
)
def test_invalid(client, path, name, data, code):
    if code == 413:
        data = b"x" * 5242881
    assert (
        client.post(path + "/documents", files={"file": (name, data)}).status_code
        == code
    )
    assert client.get(path).json()["documents"] == []


def test_text(client, path):
    upload = {"file": ("../a.txt", b"Test\nParties: A and B\n\n1. Termination  Notice")}
    assert client.post(path + "/documents", files=upload).json()["filename"] == "a.txt"
    assert client.post(path + "/documents", files=upload).status_code == 409
    assert client.get(path).json()["parties"] == "A and B"
    row = client.get(path + "/clauses").json()["items"][1]
    assert row["normalized"] == "1. termination notice" and row["page"] is None
    assert row["category"] == "Termination" and row["contract_id"] in path
    assert client.get("contracts?q=Test").json()["total"] == 1


def test_pdf(client, path):
    pdf = pymupdf.open()
    for text in ("Title", "2. Audit Rights"):
        pdf.new_page().insert_text((60, 60), text)
    assert (
        client.post(
            path + "/documents", files={"file": ("a.pdf", pdf.tobytes())}
        ).status_code
        == 201
    )
    assert client.get(path + "/clauses?offset=1").json()["items"][0]["page"] == 2


def test_errors(client):
    assert client.get("health").status_code == 200
    assert client.get("contracts/" + str(uuid4())).status_code == 404
    assert client.get("contracts?limit=0").status_code == 422
    assert client.post("contracts", json={"name": " "}).status_code == 422


def test_undisputed_invoice(client, path):
    text = b"3. Payment Terms\nUndisputed invoices are due monthly."
    assert (
        client.post(
            path + "/documents", files={"file": ("invoice.txt", text)}
        ).status_code
        == 201
    )
    row = client.get(path + "/clauses").json()["items"][0]
    assert row["category"] == "Payment Terms" and not row["uncertain"]
