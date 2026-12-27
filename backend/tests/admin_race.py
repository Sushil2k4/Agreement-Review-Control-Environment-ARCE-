"""Run after rehearse.sh. Uses synthetic principals in a unique test schema."""

import os
from concurrent.futures import ThreadPoolExecutor
from threading import Barrier
from uuid import uuid4

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session
from sqlalchemy.schema import CreateSchema

from app.auth import Access, access
from app.db import Base, Chain, User, engine
from app.services.audit_verification import verify

assert os.environ["DATABASE_URL"].endswith("/arce_rehearsal")
schema = "test_access_" + uuid4().hex
race = engine.execution_options(schema_translate_map={None: schema})
with race.begin() as c:
    c.execute(CreateSchema(schema))
    Base.metadata.create_all(c)
with Session(race) as db:
    db.add(Chain(id=1, number=0, digest="0" * 64))
    for name in ("left", "right"):
        db.add(
            User(
                email=name + "@example.test",
                full_name=name,
                role="ADMIN",
                clerk_user_id="user_" + name,
            )
        )
    db.commit()
    ids = list(db.scalars(select(User.id)))
start = Barrier(2)


def attempt(i):
    with Session(race) as db:
        actor = db.get(User, ids[i])
        start.wait(10)
        try:
            access(actor, ids[1 - i], Access(role="ADMIN", is_active=False), db)
            return 200
        except HTTPException as exc:
            return exc.status_code


with ThreadPoolExecutor(2) as pool:
    results = sorted(pool.map(attempt, [0, 1]))
with Session(race) as db:
    active = list(db.scalars(select(User).where(User.is_active)))
    chain = verify(db)
    print(results, len(active), chain)
    assert (
        results == [200, 403]
        and len(active) == 1
        and chain.valid
        and chain.checked == 1
    )
