"""Chain legacy events at import time without inventing authenticated actors."""

import hashlib, json
from datetime import timezone
import sqlalchemy as sa
from alembic import op

revision = "v2_chain"
down_revision = "v2_versions"


def upgrade():
    op.create_table(
        "audit_head",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("number", sa.Integer, nullable=False),
        sa.Column("digest", sa.String, nullable=False),
        sa.CheckConstraint("id=1"),
    )
    op.add_column(
        "review_events",
        sa.Column("version_id", sa.Uuid(), sa.ForeignKey("document_versions.id")),
    )
    for name, t in [
        ("sequence", sa.Integer),
        ("previous_hash", sa.String),
        ("event_hash", sa.String),
    ]:
        op.add_column("review_events", sa.Column(name, t))
    conn = op.get_bind()
    conn.execute(
        sa.text(
            "UPDATE review_events e SET version_id=v.id FROM document_versions v WHERE v.contract_id=e.contract_id AND v.number=1"
        )
    )
    previous = "0" * 64
    n = 0
    for n, row in enumerate(
        conn.execute(
            sa.text("SELECT * FROM review_events ORDER BY created_at,id")
        ).mappings(),
        1,
    ):
        data = dict(row)
        data.pop("event_hash")
        data.update(
            sequence=n,
            previous_hash=previous,
            created_at=row["created_at"]
            .astimezone(timezone.utc)
            .isoformat(timespec="microseconds"),
        )
        value = hashlib.sha256(
            json.dumps(
                data,
                default=str,
                ensure_ascii=False,
                sort_keys=True,
                separators=(",", ":"),
            ).encode()
        ).hexdigest()
        conn.execute(
            sa.text(
                "UPDATE review_events SET sequence=:n,previous_hash=:prev,event_hash=:digest WHERE id=:id"
            ),
            dict(n=n, prev=previous, digest=value, id=row["id"]),
        )
        previous = value
    conn.execute(
        sa.text("INSERT INTO audit_head VALUES(1,:n,:digest)"),
        dict(n=n, digest=previous),
    )
    for name in ["sequence", "previous_hash", "event_hash"]:
        op.alter_column("review_events", name, nullable=False)
    op.create_unique_constraint("uq_sequence", "review_events", ["sequence"])
    op.execute("""CREATE FUNCTION reject_history_change() RETURNS trigger LANGUAGE plpgsql AS $$
 BEGIN RAISE EXCEPTION 'Historical records cannot be changed'; END $$""")
    for table in ["review_events", "clauses", "contract_documents"]:
        op.execute(
            f"CREATE TRIGGER protect_history BEFORE UPDATE OR DELETE ON {table} FOR EACH ROW EXECUTE FUNCTION reject_history_change()"
        )


def downgrade():
    raise RuntimeError("Restore a backup to preserve event history")
