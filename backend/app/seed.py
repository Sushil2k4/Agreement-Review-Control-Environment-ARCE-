from pathlib import Path

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db import Contract, Policy, engine
from app.ingestion import ingest
from app.rules import analyze, defaults


def seed(db: Session) -> None:
    if db.scalar(select(Policy.id).limit(1)):
        return
    db.add_all(defaults())
    for path in sorted(
        (Path(__file__).resolve().parents[2] / "sample_data").glob("*.txt")
    ):
        c = Contract(name=path.read_text().splitlines()[0])
        db.add(c)
        db.flush()
        ingest(db, c, path.name, path.read_bytes())
        analyze(db, c)
    db.commit()


if __name__ == "__main__":
    with Session(engine) as db:
        seed(db)
        from app.auth import demo_users

        demo_users(db)
