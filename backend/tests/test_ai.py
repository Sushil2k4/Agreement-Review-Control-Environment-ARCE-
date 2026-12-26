from app.db import Clause
from app.evaluate import evaluate
from app.retrieval import assist
from app.rules import defaults


class Bad:
    def complete(self, context: str) -> str:
        return '{"decision":"ACCEPTED"}'


def test_fixed():
    result = evaluate()
    assert result["cases"] == 36
    assert result["grounding"]["supported"] == result["grounding"]["accepted"] == 1
    assert result["grounding"]["schema_valid"] == 9
    assert result["rankings"]["hybrid@0.49"]["correct_abstentions"] >= 11
    assert result["policy"]["fn"] > 0


def test_fallback():
    assert "offline" in assist([], defaults())[0]
    assert assist([], defaults(), Bad()) == ("Insufficient evidence", [])
    assert (
        "invalid"
        in assist(
            [
                Clause(
                    category="Termination",
                    original="Termination provisions",
                    uncertain=False,
                )
            ],
            defaults(),
            Bad(),
        )[0]
    )


def test_source_binding():
    import json
    from uuid import uuid4

    from app.retrieval import validate
    from app.search import retrieve

    x = Clause(
        id=uuid4(),
        version_id=uuid4(),
        section="4",
        page=1,
        original="Termination without notice",
    )
    pairs = retrieve([x], [defaults()[0]])

    def check(**overrides):
        return validate(
            json.dumps(
                {
                    "observations": [
                        {**pairs[0].source(), "quote": x.original, **overrides}
                    ]
                }
            ),
            pairs,
        )

    assert check()
    for key in ["version", "clause", "policy", "section", "quote"]:
        assert not check(**{key: "unrelated source string"})
    assert not check(page=2)
