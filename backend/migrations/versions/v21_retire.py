"""Retire the isolated local credentials after v21_clerk rehearsal."""

from alembic import op

revision = "v21_retire"
down_revision = "v21_clerk"


def upgrade():
    # Deliberately narrow: no CASCADE, no change to user or event records.
    op.execute("DROP TABLE arce_rollback.login_sessions")
    op.execute("DROP TABLE arce_rollback.credentials")
    op.execute("DROP SCHEMA arce_rollback")


def downgrade():
    raise RuntimeError(
        "Retired credentials cannot be recovered from application data. Use a private pre-cutover backup."
    )
