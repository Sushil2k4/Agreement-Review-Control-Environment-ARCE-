"""Drop migration credentials before starting the HTTP process."""

import os
import secrets
import sys

from psycopg import connect, sql
from sqlalchemy.engine import make_url


def start() -> None:
    owner = make_url(os.environ.pop("DATABASE_URL"))
    password = secrets.token_hex(32)
    role = "arce_runtime"
    with connect(
        owner.set(drivername="postgresql").render_as_string(hide_password=False)
    ) as db:
        # The role is dedicated to this single API container and rotated at startup.
        if not db.execute(
            "SELECT 1 FROM pg_roles WHERE rolname='arce_runtime'"
        ).fetchone():
            db.execute(
                "CREATE ROLE arce_runtime LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE"
            )
        if db.execute(
            "SELECT rolsuper OR rolcreatedb OR rolcreaterole OR rolreplication OR rolbypassrls FROM pg_roles WHERE rolname='arce_runtime'"
        ).fetchone()[0]:
            raise RuntimeError("Unexpected privileged runtime role")
        db.execute(
            sql.SQL("ALTER ROLE arce_runtime PASSWORD {}").format(sql.Literal(password))
        )
        db.execute("GRANT USAGE ON SCHEMA public TO arce_runtime")
        db.execute(
            "GRANT SELECT,INSERT ON contracts,contract_documents,document_versions,clauses,findings,review_events,users,policy_rules,login_sessions TO arce_runtime"
        )
        db.execute("GRANT UPDATE ON contracts,policy_rules,users TO arce_runtime")
        db.execute("GRANT UPDATE(status,snapshot) ON document_versions TO arce_runtime")
        db.execute("GRANT UPDATE(status) ON findings TO arce_runtime")
        db.execute("GRANT SELECT,UPDATE ON audit_head TO arce_runtime")
        db.execute("GRANT DELETE ON login_sessions TO arce_runtime")
    os.environ.pop("DEMO_PASSWORD", None)
    os.environ["DATABASE_URL"] = owner.set(
        username=role, password=password
    ).render_as_string(hide_password=False)
    os.execv(
        sys.executable,
        [
            sys.executable,
            "-m",
            "uvicorn",
            "app.main:app",
            "--no-access-log",
            "--no-proxy-headers",
            "--host",
            "0.0.0.0",
        ],
    )


if __name__ == "__main__":
    start()
