import os
import unittest
from unittest.mock import patch

from app.database import database_url


class DatabaseConfigTest(unittest.TestCase):
    """Scelta del database e controlli richiesti in produzione."""

    def test_default_is_local_sqlite(self):
        """Senza variabili d'ambiente il database predefinito è SQLite locale."""
        # Ignora le variabili locali per verificare il valore predefinito.
        with patch.dict(os.environ, {}, clear=True):
            self.assertEqual(database_url().get_backend_name(), "sqlite")

    def test_production_uses_neon_url_with_psycopg(self):
        """In produzione l'URL PostgreSQL viene usato con il driver psycopg e sslmode."""
        environment = {
            "APP_ENV": "production",
            "DATABASE_URL": "postgresql://user:password@example.com/library?sslmode=require",
        }
        with patch.dict(os.environ, environment, clear=True):
            url = database_url()
            self.assertEqual(url.drivername, "postgresql+psycopg")
            self.assertEqual(url.query["sslmode"], "require")

    def test_production_requires_postgresql(self):
        """In produzione un URL vuoto o SQLite viene rifiutato con ValueError."""
        for value in ("", "sqlite:///local.db"):
            with self.subTest(value=value):
                environment = {"APP_ENV": "production", "DATABASE_URL": value}
                with patch.dict(os.environ, environment, clear=True):
                    with self.assertRaises(ValueError):
                        database_url()

    def test_invalid_environment_is_rejected(self):
        """Un valore di APP_ENV non riconosciuto (es. refuso) viene rifiutato."""
        with patch.dict(os.environ, {"APP_ENV": "prodution"}, clear=True):
            with self.assertRaises(ValueError):
                database_url()


if __name__ == "__main__":
    unittest.main()
