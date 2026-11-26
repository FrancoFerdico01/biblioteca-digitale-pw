import os
import unittest
from unittest.mock import patch

from app.database import database_url


class DatabaseConfigTest(unittest.TestCase):
    def test_default_is_local_sqlite(self):
        with patch.dict(os.environ, {}, clear=True):
            self.assertEqual(database_url().get_backend_name(), "sqlite")

    def test_production_uses_neon_url_with_psycopg(self):
        with patch.dict(os.environ, {
            "APP_ENV": "production",
            "DATABASE_URL": "postgresql://user:password@example.com/library?sslmode=require",
        }, clear=True):
            url = database_url()
            self.assertEqual(url.drivername, "postgresql+psycopg")
            self.assertEqual(url.query["sslmode"], "require")

    def test_production_requires_postgresql(self):
        for value in ("", "sqlite:///local.db"):
            with self.subTest(value=value), patch.dict(os.environ, {
                "APP_ENV": "production", "DATABASE_URL": value,
            }, clear=True), self.assertRaises(ValueError):
                database_url()

    def test_invalid_environment_is_rejected(self):
        with patch.dict(os.environ, {"APP_ENV": "prodution"}, clear=True):
            with self.assertRaises(ValueError):
                database_url()


if __name__ == "__main__":
    unittest.main()
