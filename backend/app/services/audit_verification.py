"""Version 1 audit encoding. No ORM mutation or event builder dependency."""

import hashlib
import json
from datetime import timezone

from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db import Chain, Event

GENESIS = "0" * 64
FIELDS = (
    "id",
    "sequence",
    "actor_id",
    "actor",
    "contract_id",
    "version_id",
    "finding_id",
    "action",
    "previous",
    "current",
    "justification",
    "created_at",
    "previous_hash",
)


def digest(event: Event) -> str:
    payload = {k: getattr(event, k) for k in FIELDS}
    if event.member_id is not None:
        payload["member_id"] = event.member_id
    t = event.created_at
    if t.tzinfo is None:
        t = t.replace(tzinfo=timezone.utc)
    payload["created_at"] = t.astimezone(timezone.utc).isoformat(
        timespec="microseconds"
    )
    return hashlib.sha256(
        json.dumps(
            payload,
            default=str,
            ensure_ascii=False,
            sort_keys=True,
            separators=(",", ":"),
        ).encode()
    ).hexdigest()


class Verification(BaseModel):
    valid: bool
    checked: int
    first_invalid: int | None = None
    reason: str | None = None


def verify(db: Session) -> Verification:
    head = db.get(Chain, 1, with_for_update={"read": True}, populate_existing=True)
    last = GENESIS
    count = 0

    def bad(reason: str) -> Verification:
        return Verification(
            valid=False, checked=count, first_invalid=count + 1, reason=reason
        )

    if not head:
        return bad("Missing chain head")
    for e in db.scalars(
        select(Event)
        .order_by(Event.sequence)
        .execution_options(populate_existing=True, yield_per=256)
    ):
        if e.sequence != count + 1:
            return bad("Sequence gap")
        if e.previous_hash != last:
            return bad("Broken link")
        if e.event_hash != digest(e):
            return bad("Event hash mismatch")
        last = e.event_hash
        count += 1
    if count != head.number or last != head.digest:
        return bad("Chain head mismatch")
    return Verification(valid=True, checked=count)
