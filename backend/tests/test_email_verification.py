import unittest
from urllib.parse import parse_qs, urlparse

from fastapi import BackgroundTasks, HTTPException
from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker

from app.database import Base
from app.models import User
from app.routers.auth import login, register, verify_email
from app.schemas import EmailVerificationIn, UserCreate, UserLogin
from app.security import (
    create_access_token,
    create_registration_token,
    decode_access_token,
    decode_registration_token,
)

EMAIL = "mario@esempio.it"
PASSWORD = "password123"


class EmailVerificationTest(unittest.TestCase):
    def setUp(self):
        self.engine = create_engine("sqlite://")
        Base.metadata.create_all(self.engine)
        self.addCleanup(self.engine.dispose)
        self.sessions = sessionmaker(bind=self.engine)

    def _register(self, email=EMAIL):
        """Esegue la registrazione e restituisce il token contenuto nell'email inviata."""
        data = UserCreate(
            first_name="Mario", last_name="Rossi", email=email,
            phone="+39 333 1234567", password=PASSWORD,
        )
        tasks = BackgroundTasks()
        with self.sessions() as db:
            register(data, background_tasks=tasks, db=db)
        self.assertEqual(len(tasks.tasks), 1)
        link = tasks.tasks[0].args[2]
        return parse_qs(urlparse(link).query)["token"][0]

    def _users_with_email(self, email=EMAIL):
        with self.sessions() as db:
            return db.scalars(select(User).where(User.email == email)).all()

    def test_registration_does_not_create_user_until_confirmed(self):
        self._register()
        self.assertEqual(self._users_with_email(), [])
        with self.sessions() as db:
            with self.assertRaises(HTTPException) as ctx:
                login(UserLogin(email=EMAIL, password=PASSWORD), db=db)
            self.assertEqual(ctx.exception.status_code, 401)

    def test_confirmation_creates_verified_user_who_can_login(self):
        token = self._register()
        with self.sessions() as db:
            verify_email(EmailVerificationIn(token=token), db=db)
        users = self._users_with_email()
        self.assertEqual(len(users), 1)
        self.assertTrue(users[0].is_verified)
        with self.sessions() as db:
            self.assertIsNotNone(login(UserLogin(email=EMAIL, password=PASSWORD), db=db).access_token)

    def test_confirmation_link_opened_twice_does_not_duplicate_user(self):
        token = self._register()
        with self.sessions() as db:
            verify_email(EmailVerificationIn(token=token), db=db)
        with self.sessions() as db:
            self.assertEqual(verify_email(EmailVerificationIn(token=token), db=db)["message"], "Email già confermata")
        self.assertEqual(len(self._users_with_email()), 1)

    def test_invalid_confirmation_token_is_rejected(self):
        with self.sessions() as db:
            with self.assertRaises(HTTPException) as ctx:
                verify_email(EmailVerificationIn(token="non-valido"), db=db)
            self.assertEqual(ctx.exception.status_code, 400)

    def test_registration_token_and_access_token_are_not_interchangeable(self):
        token = create_registration_token({"email": EMAIL})
        self.assertIsNone(decode_access_token(token))
        self.assertIsNone(decode_registration_token(create_access_token(1)))
