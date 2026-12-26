"""Small fixed corpus and simulated responses. No external calls."""

import json
from uuid import uuid4

from pydantic import ValidationError

from app.db import Clause, Contract
from app.retrieval import Output, retrieve, validate
from app.rules import check, defaults


def evaluate() -> dict[str, str]:
    p = defaults()[0]
    scores = []
    hits = 0
    for text, expected in [
        ("Termination requires 30 days written notice", False),
        ("Termination requires 5 days written notice", True),
        ("", True),
        ("Payment invoices", True),
    ]:
        relevant = text.startswith("Termination")
        rows = (
            [
                Clause(
                    category=p.category if relevant else "Payment Terms",
                    original=text,
                    normalized=text.lower(),
                    uncertain=False,
                )
            ]
            if text
            else []
        )
        hits += bool(retrieve(rows, [p])) == relevant
        scores.append((bool(check(p, Contract(), rows)), expected))
    x = Clause(
        id=uuid4(),
        original="Termination requires 5 days written notice",
        category=p.category,
        uncertain=False,
    )
    pairs = retrieve([x], [p])
    valid = accepted = grounded = 0
    for quote, code in [
        (x.original, p.code),
        ("Termination invented", p.code),
        (x.original, "fake"),
        ("Payment invoices", p.code),
        ("", ""),
    ]:
        raw = (
            json.dumps(
                {"observations": [dict(quote=quote, policy=code, clause=str(x.id))]}
            )
            if code
            else "{"
        )
        try:
            Output.model_validate_json(raw)
        except ValidationError:
            continue
        valid += 1
        for row, rule, span in validate(raw, pairs):
            accepted += 1
            grounded += row.id == x.id and rule.code == p.code and span in x.original
    tp = sum(a and b for a, b in scores)
    return dict(
        retrieval_or_abstention=f"{hits}/4",
        simulated_schema=f"{valid}/5",
        accepted_references=f"{grounded}/{accepted}",
        precision=f"{tp}/{sum(a for a, b in scores)}",
        recall=f"{tp}/{sum(b for a, b in scores)}",
    )


if __name__ == "__main__":
    print(evaluate())
