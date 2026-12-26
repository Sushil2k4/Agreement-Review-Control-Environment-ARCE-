from app.evaluate import evaluate
from app.retrieval import assist
from app.rules import defaults
from app.db import Clause


class Bad:
    def complete(self, context: str) -> str:
        return '{"decision":"ACCEPTED"}'


def test_fixed():
    assert evaluate() == dict(
        retrieval_or_abstention="4/4",
        simulated_schema="4/5",
        accepted_references="1/1",
        precision="3/3",
        recall="3/3",
    )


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
