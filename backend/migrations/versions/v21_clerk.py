"""Preserve credentials outside the runtime role until operator cutover."""

import sqlalchemy as sa
from alembic import op

revision = "v21_clerk"
down_revision = "v2_chain"


def upgrade():
    op.add_column("users", sa.Column("clerk_user_id", sa.String()))
    op.create_index("ix_users_clerk_user_id", "users", ["clerk_user_id"], unique=True)
    op.execute("CREATE SCHEMA arce_rollback")
    op.execute("REVOKE ALL ON SCHEMA arce_rollback FROM PUBLIC")
    op.execute(
        "CREATE TABLE arce_rollback.credentials AS SELECT id,password_hash FROM users"
    )
    op.execute("ALTER TABLE login_sessions SET SCHEMA arce_rollback")
    op.drop_column("users", "password_hash")


def downgrade():
    conn = op.get_bind()
    if conn.scalar(
        sa.text(
            "SELECT count(*) FROM users WHERE clerk_user_id IS NOT NULL OR id NOT IN (SELECT id FROM arce_rollback.credentials)"
        )
    ):
        raise RuntimeError("Reconcile converted memberships before rollback")
    op.add_column("users", sa.Column("password_hash", sa.String()))
    op.execute(
        "UPDATE users u SET password_hash=c.password_hash FROM arce_rollback.credentials c WHERE c.id=u.id"
    )
    op.alter_column("users", "password_hash", nullable=False)
    op.execute("ALTER TABLE arce_rollback.login_sessions SET SCHEMA public")
    op.execute("TRUNCATE login_sessions")
    op.execute("DROP TABLE arce_rollback.credentials")
    op.execute("DROP SCHEMA arce_rollback")
    op.drop_index("ix_users_clerk_user_id", table_name="users")
    op.drop_column("users", "clerk_user_id")
