import unittest
from unittest import mock
from urllib.parse import parse_qs, urlparse

from fastapi import BackgroundTasks, HTTPException
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app import mailer, security
from app.database import Base
from app.models import User
from app.routers.auth import forgot_password, login, reset_password
from app.schemas import ForgotPasswordIn, PasswordResetIn, UserLogin
from app.security import create_access_token, hash_password

EMAIL = "mario@esempio.it"
OLD_PASSWORD = "password123"
NEW_PASSWORD = "nuovaPassword456"


class PasswordResetTest(unittest.TestCase):
    """Richiesta di recupero e utilizzo del token di reset."""

    def setUp(self):
        self.engine = create_engine("sqlite://")
        self.addCleanup(self.engine.dispose)
        Base.metadata.create_all(self.engine)
        self.sessions = sessionmaker(bind=self.engine)
        with self.sessions() as db:
            db.add(User(
                first_name="Mario", last_name="Rossi", email=EMAIL, phone="+39 333 1234567",
                hashed_password=hash_password(OLD_PASSWORD), is_verified=True,
            ))
            db.commit()

    def _request_reset(self, email=EMAIL):
        """Restituisce il token inviato via email, se presente."""
        tasks = BackgroundTasks()
        with self.sessions() as db:
            forgot_password(ForgotPasswordIn(email=email), background_tasks=tasks, db=db)
        if not tasks.tasks:
            return None
        link = tasks.tasks[0].args[2]
        return parse_qs(urlparse(link).query)["token"][0]

    def _reset(self, token, password=NEW_PASSWORD):
        with self.sessions() as db:
            return reset_password(PasswordResetIn(token=token, password=password), db=db)

    def test_missing_email_configuration_logs_a_generic_message(self):
        """Senza configurazione email il log è generico: WARNING in sviluppo, ERROR in produzione."""
        for environment, level in (("development", "WARNING"), ("production", "ERROR")):
            with self.subTest(environment=environment):
                with mock.patch.dict(mailer.os.environ, {"APP_ENV": environment}, clear=True):
                    with self.assertLogs(mailer.logger, level=level) as logs:
                        mailer.send_password_reset_email(
                            EMAIL, "Mario", "http://example.test/reset"
                        )
                self.assertIn("Invio email non configurato", logs.output[0])
                self.assertNotIn("conferma", logs.output[0])

    def test_unknown_email_gets_same_response_and_no_email(self):
        """Un'email sconosciuta riceve la stessa risposta di una registrata, senza invio di email."""
        # La risposta non deve rivelare se l'indirizzo è registrato.
        tasks = BackgroundTasks()
        with self.sessions() as db:
            known = forgot_password(
                ForgotPasswordIn(email=EMAIL), background_tasks=BackgroundTasks(), db=db
            )
            unknown = forgot_password(
                ForgotPasswordIn(email="nessuno@esempio.it"), background_tasks=tasks, db=db
            )
        self.assertEqual(known, unknown)
        self.assertEqual(tasks.tasks, [])

    def test_reset_changes_password_and_token_cannot_be_reused(self):
        """Il reset cambia la password, invalida la vecchia e il token non può essere riutilizzato."""
        token = self._request_reset()
        self.assertEqual(self._reset(token)["message"], "Password aggiornata")

        with self.sessions() as db:
            result = login(UserLogin(email=EMAIL, password=NEW_PASSWORD), db=db)
            self.assertIsNotNone(result.access_token)
        with self.sessions() as db:
            # Il token emesso prima del cambio password non è più utilizzabile.
            with self.assertRaises(HTTPException) as ctx:
                login(UserLogin(email=EMAIL, password=OLD_PASSWORD), db=db)
            self.assertEqual(ctx.exception.status_code, 401)

        with self.assertRaises(HTTPException) as ctx:
            self._reset(token, password="altraPassword789")
        self.assertEqual(ctx.exception.status_code, 400)

    def test_reset_confirms_unverified_email(self):
        """Reimpostando la password, un'email non ancora verificata viene confermata."""
        with self.sessions() as db:
            db.query(User).filter(User.email == EMAIL).update({"is_verified": False})
            db.commit()
        with self.assertRaises(HTTPException) as ctx:
            with self.sessions() as db:
                login(UserLogin(email=EMAIL, password=OLD_PASSWORD), db=db)
        self.assertEqual(ctx.exception.status_code, 403)

        self._reset(self._request_reset())
        with self.sessions() as db:
            result = login(UserLogin(email=EMAIL, password=NEW_PASSWORD), db=db)
            self.assertIsNotNone(result.access_token)

    def test_expired_reset_token_is_rejected(self):
        """Un token di reset scaduto viene rifiutato (400)."""
        with mock.patch.object(security, "PASSWORD_RESET_MINUTES", -1):
            token = self._request_reset()
        with self.assertRaises(HTTPException) as ctx:
            self._reset(token)
        self.assertEqual(ctx.exception.status_code, 400)

    def test_reset_token_is_not_an_access_token(self):
        """Il token di reset non viene accettato come token di accesso o di registrazione."""
        token = self._request_reset()
        self.assertIsNone(security.decode_access_token(token))
        self.assertIsNone(security.decode_registration_token(token))

    def test_access_token_cannot_reset_password(self):
        """Un token di accesso non può essere usato per reimpostare la password (400)."""
        with self.assertRaises(HTTPException) as ctx:
            self._reset(create_access_token(1))
        self.assertEqual(ctx.exception.status_code, 400)
