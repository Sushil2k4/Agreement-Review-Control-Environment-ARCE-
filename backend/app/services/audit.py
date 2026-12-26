from uuid import uuid4

from sqlalchemy.orm import Session

from app.db import Chain, Event, now
from app.services.audit_verification import digest


def append(db: Session, event: Event) -> None:
    head = db.get(Chain, 1, with_for_update=True, populate_existing=True)
    if head is None:
        raise RuntimeError("Audit head missing")
    event.created_at = now()
    event.id = uuid4()
    event.sequence = head.number + 1
    event.previous_hash = head.digest
    event.event_hash = digest(event)
    head.number, head.digest = event.sequence, event.event_hash
    db.add(event)
    db.flush()
