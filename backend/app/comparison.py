import os
import re
from collections import Counter, defaultdict
from uuid import UUID

from fastapi import HTTPException
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db import Clause, Finding, Version
from app.schemas import Issue, Segment


class Change(BaseModel):
    outcome: str
    before: Segment | None
    after: Segment | None
    score: float | None


class Report(BaseModel):
    changes: list[Change]
    affected: list[str]
    new: list[Issue]
    resolved: list[Issue]
    previous: list[Issue]
    current: list[Issue]


def words(row: Segment) -> set[str]:
    return set(re.findall(r"\w+", row.normalized))


def diff(
    old: list[Segment], new: list[Segment], threshold: float | None = None
) -> list[Change]:
    floor = (
        threshold
        if threshold is not None
        else float(os.getenv("MATCH_THRESHOLD", "0.42"))
    )
    if not 0 < floor <= 1:
        raise ValueError("Invalid MATCH_THRESHOLD")
    if len(old) * len(new) > 250000:
        raise HTTPException(413, "Too many clause pairs for synchronous comparison")
    left, right = map(lambda rows: [words(x) for x in rows], (old, new))
    candidates = defaultdict(list)
    reverse = defaultdict(list)
    index = defaultdict(set)
    for j, y in enumerate(new):
        for token in right[j]:
            index[(y.category, token)].add(j)
    for i, x in enumerate(old):
        matches = Counter(j for token in left[i] for j in index[(x.category, token)])
        for j, n in matches.items():
            y = new[j]
            score = n / (len(left[i]) + len(right[j]) - n)
            if x.section == y.section and not x.section.startswith("Block"):
                score += 0.10
            if x.normalized == y.normalized:
                score = 1.20
            if score >= floor:
                candidates[i].append((score, j))
                reverse[j].append((score, i))

    def best(options):
        ranked = sorted(options, reverse=True)
        if not ranked or (len(ranked) > 1 and ranked[0][0] - ranked[1][0] < 0.05):
            return None
        return ranked[0][1]

    result = []
    used = set()
    for i, x in enumerate(old):
        j = best(candidates[i])
        if j is None or best(reverse[j]) != i:
            result.append(
                Change(
                    outcome="UNMATCHED" if candidates[i] else "REMOVED",
                    before=x,
                    after=None,
                    score=None,
                )
            )
        else:
            used.add(j)
            y = new[j]
            result.append(
                Change(
                    outcome="UNCHANGED" if x.original == y.original else "MODIFIED",
                    before=x,
                    after=y,
                    score=round(min(1, max(candidates[i])[0]), 4),
                )
            )
    for j, y in enumerate(new):
        if j not in used:
            result.append(
                Change(
                    outcome="UNMATCHED" if reverse[j] else "ADDED",
                    before=None,
                    after=y,
                    score=None,
                )
            )
    return result


def compare(db: Session, contract_id: UUID, number: int) -> Report:
    vs = list(
        db.scalars(
            select(Version)
            .where(
                Version.contract_id == contract_id,
                Version.number.in_([number - 1, number]),
            )
            .order_by(Version.number)
        )
    )
    if len(vs) != 2:
        raise HTTPException(404, "Two consecutive versions required")

    def rows(v):
        return [
            Segment.model_validate(x)
            for x in db.scalars(
                select(Clause)
                .where(Clause.version_id == v.id)
                .order_by(Clause.document_id, Clause.position)
            )
        ]

    def issues(v):
        return [
            Issue.model_validate(x)
            for x in db.scalars(
                select(Finding).where(Finding.version_id == v.id).order_by(Finding.id)
            )
        ]

    changes = diff(rows(vs[0]), rows(vs[1]))
    categories = {
        x.category
        for d in changes
        if d.outcome != "UNCHANGED"
        for x in (d.before, d.after)
        if x
    }
    previous, current = map(issues, vs)
    affected = {
        p["code"] + " · " + p["expected"]
        for v in vs
        for p in v.snapshot.get("policies", [])
        if p["category"] in categories or (categories and p["kind"] == "dates")
    }

    def key(f):
        return f.policy_ref, f.description, f.method, f.observed

    def difference(a, b):
        remaining = Counter(map(key, b))
        result = []
        for f in a:
            if remaining[key(f)]:
                remaining[key(f)] -= 1
            else:
                result.append(f)
        return result

    added, removed = difference(current, previous), difference(previous, current)
    affected.update(f.policy_ref + " · " + f.expected for f in added + removed)
    return Report(
        changes=changes,
        affected=sorted(affected),
        new=added,
        resolved=removed,
        previous=previous,
        current=current,
    )
