import unittest

from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.database import Base
from app.models import User
from app.routers.auth import login
from app.schemas import UserLogin
from app.security import hash_password


class LastLoginTest(unittest.TestCase):
    """L'accesso riuscito aggiorna la data dell'ultimo login."""

    def setUp(self):
        self.engine = create_engine("sqlite://")
        self.addCleanup(self.engine.dispose)
        Base.metadata.create_all(self.engine)
        self.sessions = sessionmaker(bind=self.engine)
        with self.sessions() as db:
            db.add(User(
                first_name="Mario",
                last_name="Rossi",
                email="mario@x.it",
                hashed_password=hash_password("segreta"),
                is_verified=True,
            ))
            db.commit()

    def test_successful_login_sets_last_login(self):
        """Dopo un accesso riuscito, last_login passa da vuoto a una data."""
        # Sessioni distinte verificano che la modifica sia stata salvata.
        with self.sessions() as db:
            self.assertIsNone(db.query(User).filter_by(email="mario@x.it").one().last_login)
        with self.sessions() as db:
            login(UserLogin(email="mario@x.it", password="segreta"), db=db)
        with self.sessions() as db:
            self.assertIsNotNone(db.query(User).filter_by(email="mario@x.it").one().last_login)


if __name__ == "__main__":
    unittest.main()
