"""Operator-only first admin setup, never invoked by web requests or seeding."""

import argparse

from fastapi import HTTPException
from sqlalchemy import select, text
from sqlalchemy.orm import Session

from app.auth import Link, bind
from app.db import User, engine


def bootstrap(db: Session, link: Link) -> User:
    if db.get_bind().dialect.name == "postgresql":
        db.execute(text("LOCK TABLE users IN SHARE ROW EXCLUSIVE MODE"))
    if db.scalar(
        select(User.id).where(User.role == "ADMIN", User.clerk_user_id.is_not(None))
    ):
        raise HTTPException(409, "An administrator has already been linked")
    return bind(db, link, bootstrap=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--clerk-user-id", required=True)
    target = parser.add_mutually_exclusive_group(required=True)
    target.add_argument("--internal-id")
    target.add_argument("--create-admin", action="store_true")
    args = parser.parse_args()
    with Session(engine) as db:
        try:
            u = bootstrap(
                db, Link(clerk_user_id=args.clerk_user_id, internal_id=args.internal_id)
            )
            uid = u.id
            db.commit()
            print("Linked administrator", uid)
        except HTTPException as e:
            raise SystemExit(e.detail) from None
