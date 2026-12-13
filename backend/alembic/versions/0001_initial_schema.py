"""Initial SQLite schema for AWS Route 53 Clone.

Revision ID: 0001_initial_schema
Revises:
Create Date: 2026-12-12
"""

from __future__ import annotations

import sqlalchemy as sa

from alembic import op

revision = "0001_initial_schema"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "aws_accounts",
        sa.Column("id", sa.String(length=12), primary_key=True),
        sa.Column("account_alias", sa.String(length=64), nullable=False, unique=True),
        sa.Column("organization_id", sa.String(length=32), nullable=False),
        sa.Column("billing_plan", sa.Text(), nullable=False),
        sa.Column("created_at", sa.Text(), nullable=False),
    )

    op.create_table(
        "iam_users",
        sa.Column("id", sa.String(length=36), primary_key=True),
        sa.Column(
            "account_id",
            sa.String(length=12),
            sa.ForeignKey("aws_accounts.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("username", sa.String(length=64), nullable=False),
        sa.Column("email", sa.String(length=255), nullable=False),
        sa.Column("display_name", sa.String(length=128), nullable=False),
        sa.Column("principal_type", sa.String(length=16), nullable=False),
        sa.Column("arn", sa.Text(), nullable=False, unique=True),
        sa.Column("role_label", sa.Text(), nullable=False),
        sa.Column("password_hash", sa.Text(), nullable=False),
        sa.Column("is_active", sa.Integer(), nullable=False, server_default="1"),
        sa.Column("created_at", sa.Text(), nullable=False),
        sa.UniqueConstraint("account_id", "username", name="uq_iam_users_account_username"),
        sa.CheckConstraint("principal_type IN ('IAM_USER', 'ROOT')", name="ck_iam_principal_type"),
        sa.CheckConstraint("is_active IN (0, 1)", name="ck_iam_is_active"),
    )
    op.create_index("idx_iam_users_account_id", "iam_users", ["account_id"])
    op.create_index("idx_iam_users_email", "iam_users", ["email"])

    op.create_table(
        "user_sessions",
        sa.Column("id", sa.String(length=36), primary_key=True),
        sa.Column("token_hash", sa.String(length=64), nullable=False, unique=True),
        sa.Column(
            "user_id",
            sa.String(length=36),
            sa.ForeignKey("iam_users.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("expires_at", sa.Text(), nullable=False),
        sa.Column("revoked_at", sa.Text(), nullable=True),
        sa.Column("created_at", sa.Text(), nullable=False),
        sa.Column("last_seen_at", sa.Text(), nullable=False),
    )
    op.create_index("idx_user_sessions_user_id", "user_sessions", ["user_id"])
    op.create_index("idx_user_sessions_expires_at", "user_sessions", ["expires_at"])

    op.create_table(
        "mock_vpcs",
        sa.Column("id", sa.String(length=32), primary_key=True),
        sa.Column(
            "account_id",
            sa.String(length=12),
            sa.ForeignKey("aws_accounts.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("region", sa.String(length=32), nullable=False),
        sa.Column("name", sa.String(length=128), nullable=False),
        sa.Column("cidr_block", sa.String(length=32), nullable=False),
    )

    op.create_table(
        "hosted_zones",
        sa.Column("id", sa.String(length=32), primary_key=True),
        sa.Column(
            "account_id",
            sa.String(length=12),
            sa.ForeignKey("aws_accounts.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("domain_name", sa.String(length=253), nullable=False),
        sa.Column("zone_type", sa.String(length=16), nullable=False),
        sa.Column("comment", sa.String(length=256), nullable=False, server_default=""),
        sa.Column(
            "vpc_id",
            sa.String(length=32),
            sa.ForeignKey("mock_vpcs.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("vpc_region", sa.String(length=32), nullable=True),
        sa.Column("name_servers_json", sa.Text(), nullable=False),
        sa.Column("caller_reference", sa.String(length=64), nullable=False, unique=True),
        sa.Column("created_at", sa.Text(), nullable=False),
        sa.Column("updated_at", sa.Text(), nullable=False),
        sa.UniqueConstraint(
            "account_id", "domain_name", "zone_type", name="uq_zone_account_domain_type"
        ),
        sa.CheckConstraint("zone_type IN ('PUBLIC', 'PRIVATE')", name="ck_hosted_zones_type"),
    )
    op.create_index(
        "idx_hosted_zones_account_domain", "hosted_zones", ["account_id", "domain_name"]
    )
    op.create_index("idx_hosted_zones_account_type", "hosted_zones", ["account_id", "zone_type"])

    op.create_table(
        "dns_records",
        sa.Column("id", sa.String(length=36), primary_key=True),
        sa.Column(
            "hosted_zone_id",
            sa.String(length=32),
            sa.ForeignKey("hosted_zones.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("name", sa.String(length=253), nullable=False),
        sa.Column("record_type", sa.String(length=16), nullable=False),
        sa.Column("ttl", sa.Integer(), nullable=False, server_default="300"),
        sa.Column("routing_policy", sa.String(length=16), nullable=False, server_default="SIMPLE"),
        sa.Column("routing_identifier", sa.String(length=64), nullable=False, server_default=""),
        sa.Column("is_system_default", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("created_at", sa.Text(), nullable=False),
        sa.Column("updated_at", sa.Text(), nullable=False),
        sa.UniqueConstraint(
            "hosted_zone_id",
            "name",
            "record_type",
            "routing_identifier",
            name="uq_dns_records_rrset",
        ),
        sa.CheckConstraint(
            "record_type IN ('A', 'AAAA', 'CNAME', 'TXT', 'MX', 'NS', 'PTR', 'SRV', 'CAA')",
            name="ck_dns_records_type",
        ),
        sa.CheckConstraint("ttl >= 0 AND ttl <= 2147483647", name="ck_dns_records_ttl"),
        sa.CheckConstraint("routing_policy IN ('SIMPLE')", name="ck_dns_records_routing_policy"),
        sa.CheckConstraint("is_system_default IN (0, 1)", name="ck_dns_records_system_default"),
    )
    op.create_index(
        "idx_dns_records_zone_type_name", "dns_records", ["hosted_zone_id", "record_type", "name"]
    )
    op.create_index("idx_dns_records_zone_created", "dns_records", ["hosted_zone_id", "created_at"])

    op.create_table(
        "dns_record_values",
        sa.Column("id", sa.String(length=36), primary_key=True),
        sa.Column(
            "record_id",
            sa.String(length=36),
            sa.ForeignKey("dns_records.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("value", sa.Text(), nullable=False),
        sa.Column("sort_order", sa.Integer(), nullable=False, server_default="0"),
    )
    op.create_index(
        "idx_dns_record_values_record_order", "dns_record_values", ["record_id", "sort_order"]
    )
    op.create_index("idx_dns_record_values_value", "dns_record_values", ["value"])

    op.create_table(
        "audit_logs",
        sa.Column("id", sa.String(length=36), primary_key=True),
        sa.Column(
            "account_id",
            sa.String(length=12),
            sa.ForeignKey("aws_accounts.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "user_id",
            sa.String(length=36),
            sa.ForeignKey("iam_users.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("action", sa.String(length=64), nullable=False),
        sa.Column("resource_type", sa.String(length=32), nullable=False),
        sa.Column("resource_id", sa.String(length=64), nullable=False),
        sa.Column("summary", sa.Text(), nullable=False),
        sa.Column("created_at", sa.Text(), nullable=False),
    )
    op.create_index("idx_audit_logs_account_created", "audit_logs", ["account_id", "created_at"])


def downgrade() -> None:
    op.drop_table("audit_logs")
    op.drop_table("dns_record_values")
    op.drop_table("dns_records")
    op.drop_table("hosted_zones")
    op.drop_table("mock_vpcs")
    op.drop_table("user_sessions")
    op.drop_table("iam_users")
    op.drop_table("aws_accounts")
