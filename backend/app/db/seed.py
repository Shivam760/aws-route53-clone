from __future__ import annotations

import json
import uuid

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import hash_password
from app.db.base import utc_now_iso
from app.models import (
    AwsAccount,
    DnsRecord,
    DnsRecordValue,
    HostedZone,
    IAMUser,
    MockVPC,
)


def seed_database(db: Session) -> None:
    """Populate initial mocked AWS account, IAM users, VPCs, and sample zones idempotently."""
    settings = get_settings()
    demo_account_id = settings.demo_account_id
    existing_account = db.scalar(select(AwsAccount).where(AwsAccount.id == demo_account_id))
    if existing_account is not None:
        return

    now = utc_now_iso()
    account = AwsAccount(
        id=demo_account_id,
        account_alias=settings.demo_account_alias,
        organization_id="o-9a8b7c6d5e",
        billing_plan="Enterprise Support (Mocked)",
        created_at=now,
    )
    db.add(account)

    iam_user = IAMUser(
        id=str(uuid.uuid4()),
        account_id=demo_account_id,
        username="dns-admin",
        email="admin@acme-cloud.io",
        display_name="DNS Administrator",
        principal_type="IAM_USER",
        arn=f"arn:aws:iam::{demo_account_id}:user/dns-admin",
        role_label="AdministratorAccess (Mocked)",
        password_hash=hash_password(settings.demo_iam_password),
        is_active=1,
        created_at=now,
    )
    root_user = IAMUser(
        id=str(uuid.uuid4()),
        account_id=demo_account_id,
        username="root",
        email="root@acme-cloud.io",
        display_name="Account Root User",
        principal_type="ROOT",
        arn=f"arn:aws:iam::{demo_account_id}:root",
        role_label="RootPrincipal (Mocked)",
        password_hash=hash_password(settings.demo_root_password),
        is_active=1,
        created_at=now,
    )
    db.add_all([iam_user, root_user])

    vpc_east = MockVPC(
        id="vpc-0a1b2c3d4e5f67890",
        account_id=demo_account_id,
        region="us-east-1",
        name="prod-core-vpc",
        cidr_block="10.20.0.0/16",
    )
    vpc_west = MockVPC(
        id="vpc-0f9e8d7c6b5a43210",
        account_id=demo_account_id,
        region="us-west-2",
        name="staging-eks-vpc",
        cidr_block="10.40.0.0/16",
    )
    db.add_all([vpc_east, vpc_west])

    ns_acme = [
        "ns-204.awsdns-25.com",
        "ns-891.awsdns-47.net",
        "ns-1420.awsdns-49.org",
        "ns-1892.awsdns-44.co.uk",
    ]
    zone_acme = HostedZone(
        id="Z04829103ABC12DEF",
        account_id=demo_account_id,
        domain_name="acme-cloud.io",
        zone_type="PUBLIC",
        comment="Primary production external DNS zone",
        vpc_id=None,
        vpc_region=None,
        name_servers_json=json.dumps(ns_acme),
        caller_reference=str(uuid.uuid4()),
        created_at=now,
        updated_at=now,
    )
    db.add(zone_acme)

    def add_record(
        zone_id: str,
        name: str,
        rtype: str,
        ttl: int,
        values: list[str],
        system_default: int = 0,
    ) -> None:
        rec = DnsRecord(
            id=str(uuid.uuid4()),
            hosted_zone_id=zone_id,
            name=name,
            record_type=rtype,
            ttl=ttl,
            routing_policy="SIMPLE",
            routing_identifier="",
            is_system_default=system_default,
            created_at=now,
            updated_at=now,
        )
        db.add(rec)
        for idx, val in enumerate(values):
            db.add(
                DnsRecordValue(
                    id=str(uuid.uuid4()),
                    record_id=rec.id,
                    value=val,
                    sort_order=idx,
                )
            )

    add_record(zone_acme.id, "acme-cloud.io", "NS", 172800, ns_acme, system_default=1)
    add_record(zone_acme.id, "acme-cloud.io", "A", 300, ["192.0.2.10", "192.0.2.11"])
    add_record(zone_acme.id, "acme-cloud.io", "AAAA", 300, ["2001:db8:85a3::10"])
    add_record(zone_acme.id, "www.acme-cloud.io", "CNAME", 300, ["edge.acme-cloud.io"])
    add_record(
        zone_acme.id,
        "acme-cloud.io",
        "MX",
        3600,
        ["10 mail1.acme-cloud.io", "20 mail2.acme-cloud.io"],
    )
    add_record(
        zone_acme.id,
        "acme-cloud.io",
        "TXT",
        300,
        ['"v=spf1 include:_spf.acme-cloud.io ~all"'],
    )
    add_record(zone_acme.id, "_sip._tcp.acme-cloud.io", "SRV", 300, ["10 5 5060 sip.acme-cloud.io"])
    add_record(zone_acme.id, "acme-cloud.io", "CAA", 3600, ['0 issue "letsencrypt.org"'])

    ns_ptr = [
        "ns-311.awsdns-38.com",
        "ns-712.awsdns-25.net",
        "ns-1190.awsdns-20.org",
        "ns-1701.awsdns-20.co.uk",
    ]
    zone_ptr = HostedZone(
        id="Z09182736PTR88XYZ",
        account_id=demo_account_id,
        domain_name="2.0.192.in-addr.arpa",
        zone_type="PUBLIC",
        comment="Reverse DNS lookup zone for 192.0.2.0/24",
        vpc_id=None,
        vpc_region=None,
        name_servers_json=json.dumps(ns_ptr),
        caller_reference=str(uuid.uuid4()),
        created_at=now,
        updated_at=now,
    )
    db.add(zone_ptr)
    add_record(zone_ptr.id, "2.0.192.in-addr.arpa", "NS", 172800, ns_ptr, system_default=1)
    add_record(zone_ptr.id, "10.2.0.192.in-addr.arpa", "PTR", 300, ["api.acme-cloud.io"])

    db.commit()
