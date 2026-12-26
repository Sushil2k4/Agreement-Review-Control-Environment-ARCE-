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
    assert result["policy"]["f1"] >= 0.85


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


def test_provider_context_and_abstention():
    import json
    from uuid import uuid4

    from app.rules import expectation

    class Fixture:
        def complete(self, context):
            hit = json.loads(context)[0]
            assert hit["page"] == 2 and hit["section"] == "A"
            assert "30" in hit["requirement"]
            hit["quote"] = hit.pop("text")
            del hit["requirement"]
            return json.dumps({"observations": [hit]})

    p = defaults()[0]
    x = Clause(
        id=uuid4(),
        version_id=uuid4(),
        section="A",
        page=2,
        original="Termination without notice",
    )
    assert assist([x], [p], Fixture(), expectations={p.code: expectation(p)})[1] == [
        (x, p, x.original)
    ]
    assert (
        assist([Clause(original="Garden herbs and spices")], [p], Fixture())[0]
        == "Insufficient evidence"
    )
