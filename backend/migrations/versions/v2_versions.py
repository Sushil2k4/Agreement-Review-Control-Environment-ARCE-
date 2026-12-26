"""Keep legacy document IDs and group existing attachments."""

from alembic import op
import sqlalchemy as sa

revision = "v2_versions"
down_revision = "v2_identity"


def upgrade():
    op.add_column(
        "contracts",
        sa.Column("revision", sa.Integer, nullable=False, server_default="1"),
    )
    op.create_table(
        "document_versions",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column(
            "contract_id",
            sa.Uuid(),
            sa.ForeignKey("contracts.id"),
            nullable=False,
            index=True,
        ),
        sa.Column("number", sa.Integer(), nullable=False),
        sa.Column("status", sa.String(), nullable=False),
        sa.Column("snapshot", sa.JSON(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, index=True),
        sa.UniqueConstraint("contract_id", "number"),
        sa.CheckConstraint("number>0"),
    )
    op.execute("""INSERT INTO document_versions
 SELECT gen_random_uuid(), c.id,1,c.status,
 json_build_object('legacy',true,'title',title,'parties',parties,'effective',effective,'expiration',expiration,'law',law,'analysis',analysis),
 min(d.created_at) FROM contracts c JOIN contract_documents d ON d.contract_id=c.id GROUP BY c.id""")
    for table in ["contract_documents", "clauses", "findings"]:
        op.add_column(
            table,
            sa.Column(
                "version_id",
                sa.Uuid(),
                sa.ForeignKey("document_versions.id"),
                index=True,
            ),
        )
        op.execute(
            f"UPDATE {table} t SET version_id=v.id FROM document_versions v WHERE v.contract_id=t.contract_id"
        )
        op.alter_column(table, "version_id", nullable=False)
    for name, t in [
        ("uploader", sa.String),
        ("size", sa.Integer),
        ("mime", sa.String),
        ("storage_ref", sa.Uuid),
        ("content", sa.LargeBinary),
    ]:
        op.add_column("contract_documents", sa.Column(name, t))
    op.create_unique_constraint("uq_storage", "contract_documents", ["storage_ref"])
    op.add_column(
        "contract_documents",
        sa.Column("uploaded_by", sa.Uuid(), sa.ForeignKey("users.id")),
    )


def downgrade():
    raise RuntimeError("Version history cannot be flattened safely")
