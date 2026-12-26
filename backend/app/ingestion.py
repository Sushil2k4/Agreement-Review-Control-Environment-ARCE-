import re
from hashlib import sha256
from uuid import uuid4

import pymupdf
from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db import Clause, Contract, Document, User, Version, now

LIMIT = 5 * 1024 * 1024
PATTERNS = {
    "Termination": "terminat|cancellation",
    "Confidentiality": "confidential|non.disclosure",
    "Liability": "liabilit",
    "Indemnification": "indemn",
    "Data Protection": "data protection|personal data",
    "Governing Law": "governing law|governed by",
    "Dispute Resolution": "arbitration|dispute",
    "Audit Rights": "audit",
    "Payment Terms": "payment|invoice",
    "Renewal": "renew",
}


def parse(filename: str, data: bytes) -> list[str]:
    if len(data) > LIMIT:
        raise HTTPException(413, "Maximum file size is 5 MiB")
    try:
        if filename.lower().endswith(".txt"):
            if data.startswith(b"%PDF-"):
                raise ValueError
            pages = [data.decode("utf-8-sig")]
        elif filename.lower().endswith(".pdf"):
            if not data.startswith(b"%PDF-"):
                raise ValueError
            with pymupdf.open(stream=data, filetype="pdf") as pdf:
                if pdf.needs_pass or len(pdf) > 100 or pdf.is_repaired:
                    raise ValueError
                pages = []
                for p in pdf:
                    pages.append(p.get_text())
                    if sum(map(len, pages)) > 1000000:
                        raise ValueError
        else:
            raise HTTPException(415, "Only PDF and TXT are supported")
        if (
            not pages
            or any(
                not p.strip() or re.search(r"[\x00-\x08\x0e-\x1f]", p) for p in pages
            )
            or sum(map(len, pages)) > 1000000
        ):
            raise ValueError
        return pages
    except (ValueError, RuntimeError, pymupdf.FileDataError):
        raise HTTPException(
            422,
            "Unreadable input. Use UTF-8 text or a searchable PDF up to 100 pages and 1M characters.",
        )


def sections(text: str) -> list[str]:
    return [
        s.strip()
        for s in re.split(
            r"\n\s*\n|(?m:^(?=[ \t]*(?:Section\s+)?\d+(?:\.\d+)*[.)\s]))", text
        )
        if s.strip()
    ]


def ingest(
    db: Session, c: Contract, filename: str, data: bytes, user: User | None = None
) -> Document:
    filename = re.split(r"[\\/]", filename)[-1]
    if "\x00" in filename or len(filename) > 255:
        raise HTTPException(422, "Invalid filename")
    pages = parse(filename, data)
    v = db.scalar(
        select(Version).where(Version.contract_id == c.id, Version.number == c.revision)
    )
    if not v:
        v = Version(contract_id=c.id, number=c.revision)
        db.add(v)
        db.flush()
    if v.status != "DRAFT":
        raise HTTPException(409, "Version sealed")
    doc = Document(
        version_id=v.id,
        uploaded_by=user.id if user else None,
        uploader=user.email if user else "System",
        size=len(data),
        storage_ref=uuid4(),
        content=data,
        mime="application/pdf" if filename.lower().endswith(".pdf") else "text/plain",
        contract_id=c.id,
        filename=filename,
        digest=sha256(data).hexdigest(),
        pages=pages,
    )
    db.add(doc)
    db.flush()
    text = "\n".join(pages)
    if not c.title:
        c.title = text.strip().splitlines()[0][:200]
    for field, label in [
        ("effective", "Effective date"),
        ("expiration", "Expiration date"),
        ("parties", "Parties"),
        ("law", "Governing law"),
    ]:
        match = re.search(
            rf"(?im)^[ \t]*(?:\d+\.?[ \t]+)?{label}[ \t]*:[ \t]*(.+)$", text
        )
        if match and not getattr(c, field):
            setattr(c, field, match[1].strip()[:300])
    pos = 0
    for number, page in enumerate(pages, 1):
        for original in sections(page):
            pos += 1
            if pos > 2000:
                raise HTTPException(422, "Too many sections")
            norm = " ".join(original.casefold().split())
            cats = [
                key
                for key, pattern in PATTERNS.items()
                if re.search(r"\b(?:" + pattern + ")", norm)
            ]
            ref = re.match(r"(?:Section\s+)?\d+(?:\.\d+)*", original, re.I)
            db.add(
                Clause(
                    contract_id=c.id,
                    document_id=doc.id,
                    version_id=v.id,
                    position=pos,
                    page=number if filename.lower().endswith(".pdf") else None,
                    section=ref[0] if ref else f"Block {pos}",
                    original=original,
                    normalized=norm,
                    category=cats[0] if cats else "Other",
                    confidence=0.85 if len(cats) == 1 else 0.35,
                    uncertain=len(cats) != 1,
                )
            )
    c.updated = now()
    return doc
