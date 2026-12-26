"""Offline diagnostic set. Scores are fractions on synthetic data only."""

import csv
import json
from pathlib import Path
from uuid import uuid4

from pydantic import ValidationError
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session

from app.db import Base, Clause, Contract
from app.ingestion import ingest
from app.retrieval import Output, validate
from app.rules import check, defaults
from app.search import DEFAULT, retrieve


def citations() -> dict:
    x = Clause(
        id=uuid4(),
        version_id=uuid4(),
        section="4",
        page=2,
        original="Termination requires notice.",
    )
    hits = retrieve([x], [defaults()[0]])
    good = dict(**hits[0].source(), quote=x.original)
    mutations = [
        {},
        {"version": "foreign"},
        {"policy": "fake"},
        {"policy_version": 8},
        {"page": 9},
        {"section": "3"},
        {"clause": "alien"},
        {"quote": "Termination absent."},
        {"decision": "approve"},
    ]
    raw = [json.dumps({"observations": [dict(good, **m)]}) for m in mutations] + [
        "{",
        '{"observations":[]}',
    ]
    valid = accepted = supported = abstained = 0
    for n, payload in enumerate(raw):
        try:
            out = Output.model_validate_json(payload)
        except ValidationError:
            continue
        valid += 1
        abstained += not out.observations
        results = validate(payload, hits)
        accepted += len(results)
        supported += int(n == 0 and len(results) == 1)
    return dict(
        simulated=len(raw),
        schema_valid=valid,
        explicit_abstentions=abstained,
        accepted=accepted,
        supported=supported,
        unsupported_rate=(accepted - supported) / accepted if accepted else None,
    )


def evaluate() -> dict:
    with Path(__file__).with_name("fixtures.tsv").open(encoding="utf8") as stream:
        cases = list(csv.DictReader(stream, delimiter="|"))
    settings = [("bm25", DEFAULT), ("semantic", DEFAULT)] + [
        ("hybrid", v) for v in (0.3, 0.4, DEFAULT, 0.56, 0.65)
    ]
    counts = {f"{m}@{t}": [0, 0, 0, 0] for m, t in settings}
    engine = create_engine("sqlite://")
    Base.metadata.create_all(engine)
    correct = fields = positives = tp = fp = fn = 0
    with Session(engine) as db:
        for n, case in enumerate(cases):
            p = defaults()[int(case["policy"])]
            c = Contract(name="Fixture")
            db.add(c)
            db.flush()
            title = f"Fixture {n}"
            parties = "Willow and Hazel"
            effective = "2026-02-01"
            expiration = "2027-02-01"
            text = (
                f"{title}\nParties: {parties}\nEffective date: {effective}\nExpiration date: {expiration}\n\n"
                + case["passage"]
            )
            ingest(db, c, "fixture.txt", text.encode())
            rows = list(
                db.scalars(
                    select(Clause)
                    .where(Clause.contract_id == c.id)
                    .order_by(Clause.position)
                )
            )
            fields += sum(
                a == b
                for a, b in zip(
                    [c.title, c.parties, c.effective, c.expiration],
                    [title, parties, effective, expiration],
                )
            )
            target = rows[-1]
            correct += target.category == case["category"]
            predicted = bool(check(p, c, rows))
            expected = case["flag"] == "1"
            tp += expected and predicted
            fp += predicted and not expected
            fn += expected and not predicted
            relevant = case["relevant"] == "1"
            positives += relevant
            pool = [
                Clause(id=uuid4(), original=s)
                for s in [
                    "Payment records must be retained.",
                    "Written updates are due monthly.",
                    "The maximum number of users is ten.",
                ]
            ]
            pool.insert(n % 4, target)
            for mode, floor in settings:
                scores = counts[f"{mode}@{floor}"]
                hits = retrieve(pool, [p], floor, mode)
                scores[0] += len(hits)
                scores[3] += not relevant and not hits
                for i, h in enumerate(hits, 1):
                    if relevant and h.clause == target:
                        scores[1] += 1
                        scores[2] += 1 / i

    def ratio(a, b):
        return round(a / b, 4) if b else None

    return dict(
        cases=len(cases),
        positive_queries=positives,
        rankings={
            k: dict(
                precision=ratio(h, total),
                recall=ratio(h, positives),
                mrr=ratio(rr, positives),
                correct_abstentions=a,
                returned=total,
            )
            for k, (total, h, rr, a) in counts.items()
        },
        classification=ratio(correct, len(cases)),
        field_accuracy=ratio(fields, len(cases) * 4),
        policy=dict(
            tp=tp,
            fp=fp,
            fn=fn,
            precision=ratio(tp, tp + fp),
            recall=ratio(tp, tp + fn),
            f1=ratio(2 * tp, 2 * tp + fp + fn),
        ),
        grounding=citations(),
    )


if __name__ == "__main__":
    print(json.dumps(evaluate(), indent=2))
