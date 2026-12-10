"""Initialize database tables and seed demonstration data if empty."""
from database import Base, SessionLocal, engine
import models  # noqa: F401
from services.seed import seed_database


def main():
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_database(db)
        print("Database tables initialized and seeded.")
    finally:
        db.close()


if __name__ == "__main__":
    main()
