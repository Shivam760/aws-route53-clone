from __future__ import annotations

import sys
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent.parent / "backend"
sys.path.insert(0, str(BACKEND_DIR))

from app.db.seed import seed_database  # noqa: E402
from app.db.session import SessionLocal  # noqa: E402


def main() -> None:
    with SessionLocal() as db:
        seed_database(db)
    print("Database seeded successfully.")


if __name__ == "__main__":
    main()
