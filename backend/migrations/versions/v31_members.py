"""Scope append-only audit events to agreements or members."""

from alembic import op
import sqlalchemy as sa

revision = "v31_members"
down_revision = "v21_retire"


def upgrade():
    op.add_column(
        "review_events", sa.Column("member_id", sa.Uuid(), sa.ForeignKey("users.id"))
    )
    op.alter_column("review_events", "contract_id", nullable=True)
    op.create_check_constraint(
        "event_scope", "review_events", "(contract_id IS NULL) <> (member_id IS NULL)"
    )


def downgrade():
    op.alter_column("review_events", "contract_id", nullable=False)
    op.drop_constraint("event_scope", "review_events", type_="check")
    op.drop_column("review_events", "member_id")
