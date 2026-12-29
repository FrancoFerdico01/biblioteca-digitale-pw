import unittest
from unittest import mock
from urllib.parse import parse_qs, urlparse

from fastapi import BackgroundTasks, HTTPException
from sqlalchemy import create_engine, select
from sqlalchemy.exc import IntegrityError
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
    """Registrazione e conferma dell'indirizzo email."""

    def setUp(self):
        self.engine = create_engine("sqlite://")
        self.addCleanup(self.engine.dispose)
        Base.metadata.create_all(self.engine)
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
        """Prima della conferma l'utente non esiste e il login è rifiutato (401)."""
        self._register()
        self.assertEqual(self._users_with_email(), [])
        with self.sessions() as db:
            with self.assertRaises(HTTPException) as ctx:
                login(UserLogin(email=EMAIL, password=PASSWORD), db=db)
            self.assertEqual(ctx.exception.status_code, 401)

    def test_confirmation_creates_verified_user_who_can_login(self):
        """La conferma crea un utente verificato che può effettuare il login."""
        token = self._register()
        with self.sessions() as db:
            verify_email(EmailVerificationIn(token=token), db=db)
        users = self._users_with_email()
        self.assertEqual(len(users), 1)
        self.assertTrue(users[0].is_verified)
        with self.sessions() as db:
            result = login(UserLogin(email=EMAIL, password=PASSWORD), db=db)
            self.assertIsNotNone(result.access_token)

    def test_confirmation_link_opened_twice_does_not_duplicate_user(self):
        """Aprire due volte lo stesso link non crea un secondo utente."""
        token = self._register()
        with self.sessions() as db:
            verify_email(EmailVerificationIn(token=token), db=db)
        with self.sessions() as db:
            result = verify_email(EmailVerificationIn(token=token), db=db)
            self.assertEqual(result["message"], "Email già confermata")
        self.assertEqual(len(self._users_with_email()), 1)

    def test_used_link_does_not_recreate_deleted_account(self):
        """Un link già usato non ricrea l'account dopo che l'utente è stato eliminato."""
        token = self._register()
        with self.sessions() as db:
            verify_email(EmailVerificationIn(token=token), db=db)
        with self.sessions() as db:
            db.delete(db.scalar(select(User).where(User.email == EMAIL)))
            db.commit()
        with self.sessions() as db:
            with self.assertRaises(HTTPException) as ctx:
                verify_email(EmailVerificationIn(token=token), db=db)
            self.assertEqual(ctx.exception.status_code, 400)
        self.assertEqual(self._users_with_email(), [])

    def test_confirmation_handles_simulated_concurrent_insert(self):
        """Se un'altra richiesta inserisce l'utente nel frattempo, la risposta è comunque "già confermata"."""
        first = self._register()
        second = self._register()
        with self.sessions() as db:
            verify_email(EmailVerificationIn(token=first), db=db)
        # Il secondo link non è ancora usato: l'inserimento fallisce per l'email già presente.
        with self.sessions() as db:
            result = verify_email(EmailVerificationIn(token=second), db=db)
        self.assertEqual(result["message"], "Email già confermata")
        self.assertEqual(len(self._users_with_email()), 1)

    def test_postgresql_unique_violation_checks_existing_user(self):
        """Una violazione di unicità PostgreSQL (23505) viene trattata come "già confermata"."""
        # Simula il codice restituito da PostgreSQL, senza una connessione reale.
        class UniqueViolation(Exception):
            sqlstate = "23505"

        first = self._register()
        second = self._register()
        with self.sessions() as db:
            verify_email(EmailVerificationIn(token=first), db=db)
        existing = self._users_with_email()[0]
        error = IntegrityError("insert", {}, UniqueViolation())
        with self.sessions() as db:
            with mock.patch.object(db, "scalar", side_effect=[existing]):
                with mock.patch.object(db, "commit", side_effect=error):
                    result = verify_email(EmailVerificationIn(token=second), db=db)
        self.assertEqual(result["message"], "Email già confermata")

    def test_confirmation_surfaces_other_integrity_errors(self):
        """Gli errori di integrità diversi dalla duplicazione vengono rilanciati."""
        token = create_registration_token({
            "first_name": None,
            "last_name": "Rossi",
            "email": EMAIL,
            "hashed_password": "hash",
        })
        with self.sessions() as db:
            with self.assertRaises(IntegrityError):
                verify_email(EmailVerificationIn(token=token), db=db)
        self.assertEqual(self._users_with_email(), [])

    def test_confirmation_does_not_hide_unrelated_error_when_user_exists(self):
        """Anche se l'utente esiste, un errore non legato alla duplicazione non viene nascosto."""
        valid_token = self._register()
        with self.sessions() as db:
            verify_email(EmailVerificationIn(token=valid_token), db=db)
        existing = self._users_with_email()[0]
        invalid_token = create_registration_token({
            "first_name": None,
            "last_name": "Rossi",
            "email": EMAIL,
            "hashed_password": "hash",
        })
        with self.sessions() as db:
            with mock.patch.object(db, "scalar", side_effect=[None, existing]):
                with self.assertRaises(IntegrityError):
                    verify_email(EmailVerificationIn(token=invalid_token), db=db)

    def test_registration_reports_request_received(self):
        """La registrazione risponde con il messaggio di richiesta ricevuta e invia l'email."""
        data = UserCreate(
            first_name="Mario", last_name="Rossi", email=EMAIL,
            phone="+39 333 1234567", password=PASSWORD,
        )
        tasks = BackgroundTasks()
        with self.sessions() as db:
            result = register(data, background_tasks=tasks, db=db)
        self.assertEqual(result["message"], "Richiesta di registrazione ricevuta")
        self.assertEqual(len(tasks.tasks), 1)

    def test_invalid_confirmation_token_is_rejected(self):
        """Un token di conferma non valido viene rifiutato con 400."""
        with self.sessions() as db:
            with self.assertRaises(HTTPException) as ctx:
                verify_email(EmailVerificationIn(token="non-valido"), db=db)
            self.assertEqual(ctx.exception.status_code, 400)

    def test_registration_token_and_access_token_are_not_interchangeable(self):
        """Il token di registrazione e il token di accesso non possono essere scambiati."""
        token = create_registration_token({"email": EMAIL})
        self.assertIsNone(decode_access_token(token))
        self.assertIsNone(decode_registration_token(create_access_token(1)))
