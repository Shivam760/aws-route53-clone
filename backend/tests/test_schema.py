from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.db.seed import seed_database
from app.models import DnsRecord, DnsRecordValue, HostedZone


def test_seed_is_idempotent_and_cascade_delete_works(db_session: Session) -> None:
    seed_database(db_session)
    seed_database(db_session)

    zones = db_session.scalars(
        select(HostedZone).where(HostedZone.account_id == get_settings().demo_account_id)
    ).all()
    assert len(zones) == 2

    acme_zone = next(z for z in zones if z.domain_name == "acme-cloud.io")
    db_session.delete(acme_zone)
    db_session.commit()

    remaining_records = db_session.scalars(
        select(DnsRecord).where(DnsRecord.hosted_zone_id == acme_zone.id)
    ).all()
    assert remaining_records == []

    all_values = db_session.scalars(select(DnsRecordValue)).all()
    # Only the reverse DNS zone's records should remain
    assert len(all_values) > 0
