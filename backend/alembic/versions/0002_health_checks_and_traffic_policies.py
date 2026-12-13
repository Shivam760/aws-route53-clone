"""Add health_checks and traffic_policies tables.

Revision ID: 0002_health_checks_and_traffic_policies
Revises: 0001_initial_schema
Create Date: 2026-12-13
"""

from __future__ import annotations

import sqlalchemy as sa

from alembic import op

revision = "0002_health_checks_and_traffic_policies"
down_revision = "0001_initial_schema"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "health_checks",
        sa.Column("id", sa.String(length=36), primary_key=True),
        sa.Column(
            "account_id",
            sa.String(length=12),
            sa.ForeignKey("aws_accounts.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("name", sa.String(length=128), nullable=False),
        sa.Column("protocol", sa.String(length=8), nullable=False),
        sa.Column("target", sa.String(length=255), nullable=False),
        sa.Column("port", sa.Integer(), nullable=False),
        sa.Column("resource_path", sa.String(length=255), nullable=True),
        sa.Column("request_interval", sa.Integer(), nullable=False, server_default="30"),
        sa.Column("failure_threshold", sa.Integer(), nullable=False, server_default="3"),
        sa.Column("status", sa.String(length=16), nullable=False, server_default="HEALTHY"),
        sa.Column("created_at", sa.Text(), nullable=False),
        sa.Column("updated_at", sa.Text(), nullable=False),
        sa.CheckConstraint("protocol IN ('HTTP', 'HTTPS', 'TCP')", name="ck_hc_protocol"),
        sa.CheckConstraint("status IN ('HEALTHY', 'UNHEALTHY')", name="ck_hc_status"),
        sa.CheckConstraint("port BETWEEN 1 AND 65535", name="ck_hc_port"),
        sa.CheckConstraint("request_interval IN (10, 30)", name="ck_hc_interval"),
        sa.CheckConstraint("failure_threshold BETWEEN 1 AND 10", name="ck_hc_threshold"),
    )
    op.create_index("idx_health_checks_account", "health_checks", ["account_id"])

    op.create_table(
        "traffic_policies",
        sa.Column("id", sa.String(length=36), primary_key=True),
        sa.Column(
            "account_id",
            sa.String(length=12),
            sa.ForeignKey("aws_accounts.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("name", sa.String(length=128), nullable=False),
        sa.Column("routing_strategy", sa.String(length=16), nullable=False),
        sa.Column("version", sa.Integer(), nullable=False, server_default="1"),
        sa.Column("document_json", sa.Text(), nullable=False),
        sa.Column("comment", sa.Text(), nullable=True),
        sa.Column("created_at", sa.Text(), nullable=False),
        sa.Column("updated_at", sa.Text(), nullable=False),
        sa.CheckConstraint(
            "routing_strategy IN ('SIMPLE', 'WEIGHTED', 'LATENCY', 'FAILOVER', 'GEOLOCATION')",
            name="ck_tp_strategy",
        ),
        sa.CheckConstraint("version >= 1", name="ck_tp_version"),
    )
    op.create_index("idx_traffic_policies_account", "traffic_policies", ["account_id"])


def downgrade() -> None:
    op.drop_index("idx_traffic_policies_account", table_name="traffic_policies")
    op.drop_table("traffic_policies")
    op.drop_index("idx_health_checks_account", table_name="health_checks")
    op.drop_table("health_checks")
