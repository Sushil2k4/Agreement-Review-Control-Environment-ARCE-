from app.comparison import diff
from app.schemas import Segment


def row(text):
    return Segment.model_construct(
        normalized=text.lower(), original=text, category="Termination", section="4"
    )


def test_changes():
    a = row("Cancel on 30 days written notice")
    b = row("Cancel on 10 days written notice")
    c = row("Renew annually")
    assert diff([a], [a])[0].outcome == "UNCHANGED"
    assert diff([a], [b])[0].outcome == "MODIFIED"
    assert diff([a], [row(a.original + ".")])[0].outcome == "MODIFIED"
    assert [x.outcome for x in diff([a], [c])] == ["REMOVED", "ADDED"]
    assert {x.outcome for x in diff([a], [b, b])} == {"UNMATCHED"}
