"""Revocable accounts and authenticated actor references."""

from alembic import op
import sqlalchemy as sa

revision = "v2_identity"
down_revision = "e918cbcfc0e4"


def upgrade():
    for table, fields in [
        (
            "users",
            [
                sa.Column("email", sa.String(), nullable=False, unique=True),
                sa.Column("password_hash", sa.String(), nullable=False),
                sa.Column("full_name", sa.String(), nullable=False),
                sa.Column("role", sa.String(), nullable=False),
                sa.Column("is_active", sa.Boolean(), nullable=False),
                sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
                sa.CheckConstraint("role IN ('ADMIN','REVIEWER','READ_ONLY')"),
            ],
        ),
        (
            "login_sessions",
            [
                sa.Column(
                    "user_id",
                    sa.Uuid(),
                    sa.ForeignKey("users.id"),
                    nullable=False,
                    index=True,
                ),
                sa.Column("fingerprint", sa.String(), nullable=False, unique=True),
                sa.Column(
                    "expires", sa.DateTime(timezone=True), nullable=False, index=True
                ),
            ],
        ),
    ]:
        op.create_table(
            table,
            sa.Column("id", sa.Uuid(), primary_key=True),
            sa.Column(
                "created_at", sa.DateTime(timezone=True), nullable=False, index=True
            ),
            *fields,
        )
    op.add_column(
        "review_events", sa.Column("actor_id", sa.Uuid(), sa.ForeignKey("users.id"))
    )


def downgrade():
    raise RuntimeError("Restore a pre-upgrade backup to avoid losing actor identity")
