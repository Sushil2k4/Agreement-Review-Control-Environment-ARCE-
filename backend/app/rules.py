import re
from datetime import date

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db import Clause, Contract, Event, Finding, Policy, User, now, version
from app.retrieval import assist
from app.search import retrieve


def expectation(p: Policy) -> str:
    if p.kind == "notice":
        return f"Minimum {p.threshold} calendar days of written termination notice."
    if p.kind == "cap":
        return f"Minimum liability cap of USD {p.threshold:,}."
    if p.kind == "dates":
        return "Expiration date must follow effective date."
    return f"{p.category} clause required."


def defaults() -> list[Policy]:
    return [
        Policy(
            code=f"POL-{code}-001",
            name=name,
            category=cat,
            kind=kind,
            threshold=value,
            description="Illustrative institutional control",
            requirement=req,
            severity=level,
            active=True,
            version=1,
        )
        for code, name, cat, kind, value, req, level in [
            (
                "TERM",
                "Notice period",
                "Termination",
                "notice",
                30,
                "Require written advance notice.",
                "High",
            ),
            (
                "CAP",
                "Liability floor",
                "Liability",
                "cap",
                1000000,
                "Compare the aggregate USD limit.",
                "High",
            ),
            (
                "LAW",
                "Choice of law",
                "Governing Law",
                "presence",
                None,
                "Specify governing jurisdiction.",
                "Medium",
            ),
            (
                "AUD",
                "Audit access",
                "Audit Rights",
                "presence",
                None,
                "Provide inspection rights.",
                "High",
            ),
            (
                "DATE",
                "Term consistency",
                "Other",
                "dates",
                None,
                "Check labeled ISO dates.",
                "Medium",
            ),
            (
                "CONF",
                "Information handling",
                "Confidentiality",
                "presence",
                None,
                "Include confidentiality terms.",
                "Medium",
            ),
        ]
    ]


def finding(
    p: Policy, c: Contract, x: Clause | None, message: str, method: str = "RULE"
) -> Finding:
    ref = (
        f"{x.document_id} · {x.section}"
        if x
        else "All extracted sections · no matching evidence"
    )
    if x and x.page:
        ref += f" · p. {x.page}"
    return Finding(
        contract_id=c.id,
        clause_id=x.id if x else None,
        policy_id=p.id,
        policy_ref=f"{p.code} v{p.version}",
        category=p.category,
        severity=p.severity,
        description=message,
        expected=expectation(p) + " " + p.requirement,
        observed=x.original if x else None,
        evidence=ref,
        method=method,
    )


def check(p: Policy, c: Contract, rows: list[Clause]) -> list[Finding]:
    if p.kind == "dates":
        if not (c.effective and c.expiration):
            return []
        x = next((r for r in rows if c.expiration in r.original), None)
        try:
            if date.fromisoformat(c.expiration) > date.fromisoformat(c.effective):
                return []
            msg = f"Expiration {c.expiration} does not follow effective date {c.effective}"
        except ValueError:
            msg = "Check date format manually"
        return [finding(p, c, x, msg)]
    matches = [r for r in rows if r.category == p.category]
    if not matches:
        return [
            finding(
                p,
                c,
                None,
                f"No {p.category.lower()} section detected. Verify manually.",
            )
        ]
    issues = []
    for x in matches:
        msg = None
        if x.uncertain:
            msg = "Mixed categories. Check classification."
        elif p.kind == "presence":
            if p.category == "Governing Law" and not re.search(
                r"(?:governing law\s*[:\-]?|governed by)\s+[a-z]{2}", x.normalized
            ):
                msg = "Verify governing jurisdiction"
        else:
            notice = p.kind == "notice"
            pattern = (
                r"\b(\d+) (?:calendar )?days?['’]?(?: prior)? written notice"
                if notice
                else r"(?:usd\s*|\$\s*)(\d[\d,]*)(?![\d,]|\.\d| million| billion)"
            )
            values = re.findall(pattern, x.normalized)
            if len(values) != 1 or (
                not notice and not re.search(r"cap|limit|exceed", x.normalized)
            ):
                msg = "Threshold unclear. Check manually."
            elif not re.fullmatch(
                r"(?:[0-9]{1,12}|[0-9]{1,3}(?:,[0-9]{3}){1,3})", values[0]
            ):
                msg = "Threshold unclear. Check manually."
            elif int(values[0].replace(",", "")) < p.threshold:
                msg = (
                    "Notice period below minimum"
                    if notice
                    else "Liability cap below minimum"
                )
        if msg:
            issues.append(finding(p, c, x, msg))
    return issues


def analyze(db: Session, c: Contract, user: User | None = None) -> None:
    if not db.scalar(select(Clause.id).where(Clause.contract_id == c.id).limit(1)):
        raise HTTPException(409, "Attach a document first")
    v = version(db, c)
    rows = list(
        db.scalars(
            select(Clause)
            .where(Clause.version_id == v.id)
            .order_by(Clause.document_id, Clause.position)
        )
    )
    if not rows:
        raise HTTPException(409, "Attach a document first")
    policies = list(db.scalars(select(Policy).where(Policy.active)))
    if not policies:
        raise HTTPException(409, "No active policies")
    issues = [item for p in policies for item in check(p, c, rows)]

    hits = retrieve(rows, policies)
    c.analysis, suggestions = assist(
        rows,
        policies,
        pairs=hits,
        expectations={p.code: expectation(p) + " " + p.requirement for p in policies},
    )
    for x, p, quote in suggestions:
        if any(i.policy_id == p.id and i.clause_id == x.id for i in issues):
            continue
        item = finding(
            p, c, x, "Potential policy exception. Inspect selected language.", "AI"
        )
        item.observed = quote
        issues.append(item)
    for issue in issues:
        issue.version_id = v.id
    db.add_all(issues)
    c.status = "AWAITING_REVIEW" if issues else "NO_FLAGS"

    v.status = c.status
    v.snapshot = {
        k: getattr(c, k)
        for k in ("title", "parties", "effective", "expiration", "law", "analysis")
    }
    v.snapshot["retrieval"] = [hit.trace() for hit in hits]
    v.snapshot["policies"] = [
        dict(
            code=p.code,
            category=p.category,
            kind=p.kind,
            version=p.version,
            expected=expectation(p) + " " + p.requirement,
        )
        for p in policies
    ]
    from app.services.audit import append

    append(
        db,
        Event(
            version_id=v.id,
            contract_id=c.id,
            actor=user.email if user else "System",
            actor_id=user.id if user else None,
            action="Analysis",
            previous="DRAFT",
            current=c.status,
        ),
    )
    c.updated = now()
    db.flush()
