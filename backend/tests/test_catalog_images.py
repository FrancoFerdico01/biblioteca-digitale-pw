import tempfile
import unittest
from datetime import date
from pathlib import Path
from unittest.mock import patch

from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker

from app import catalog_seed, uploads
from app.database import Base
from app.models import Book, Event


BOOKS = [
    {
        "title": "Libro",
        "author": "Autore",
        "genre": "Narrativa",
        "location": "Biblioteca",
        "available_books": 2,
        "image": "/images/books/copertina.jpg",
    }
]

EVENTS = [
    {
        "title": "Evento",
        "description": "Descrizione",
        "date": "2030-01-01",
        "time": "4:00 PM",
        "location": "Biblioteca",
        "available_places": 10,
        "image": "/images/events/evento.jpg",
    }
]


class CatalogImagesTest(unittest.TestCase):
    def setUp(self):
        self.engine = create_engine("sqlite://")
        Base.metadata.create_all(self.engine)
        self.sessions = sessionmaker(bind=self.engine)
        self.session_patch = patch.object(catalog_seed, "SessionLocal", self.sessions)
        self.load_patch = patch.object(
            catalog_seed, "load", side_effect=lambda name: BOOKS if name == "books.json" else EVENTS
        )
        self.session_patch.start()
        self.load_patch.start()
        self.addCleanup(self.session_patch.stop)
        self.addCleanup(self.load_patch.stop)
        self.addCleanup(self.engine.dispose)

    def test_imports_images_for_new_books(self):
        catalog_seed.seed_catalog()
        with self.sessions() as db:
            book = db.scalar(select(Book))
            self.assertEqual(book.image_url, BOOKS[0]["image"])

    def test_imports_images_for_new_events(self):
        catalog_seed.seed_catalog()
        with self.sessions() as db:
            event = db.scalar(select(Event))
            self.assertEqual(event.image_url, EVENTS[0]["image"])

    def test_updates_missing_event_image_without_overwriting_uploaded_image(self):
        with self.sessions() as db:
            db.add(Event(
                title="Evento", event_date=date(2029, 1, 1), event_time="16:00",
                location="Biblioteca", total_seats=10, available_seats=10,
            ))
            db.commit()
        catalog_seed.seed_catalog()
        with self.sessions() as db:
            event = db.scalar(select(Event))
            self.assertEqual(event.image_url, EVENTS[0]["image"])
            event.image_url = "/uploads/custom.jpg"
            db.commit()
        catalog_seed.seed_catalog()
        with self.sessions() as db:
            event = db.scalar(select(Event))
            self.assertEqual(event.image_url, "/uploads/custom.jpg")

    def test_updates_missing_images_without_overwriting_existing_covers(self):
        with self.sessions() as db:
            db.add_all([
                Book(title="Libro", author="Autore", image_url=None),
                Book(title="Altro", author="Autore", image_url="/uploads/custom.jpg"),
            ])
            db.commit()
        catalog_seed.seed_catalog()
        with self.sessions() as db:
            book = db.scalar(select(Book).where(Book.title == "Libro"))
            self.assertEqual(book.image_url, BOOKS[0]["image"])
            book.image_url = "/uploads/custom.jpg"
            db.commit()
        catalog_seed.seed_catalog()
        with self.sessions() as db:
            book = db.scalar(select(Book).where(Book.title == "Libro"))
            self.assertEqual(book.image_url, "/uploads/custom.jpg")

    def test_public_image_does_not_delete_an_uploaded_file_with_same_name(self):
        with tempfile.TemporaryDirectory() as directory:
            image = Path(directory) / "copertina.jpg"
            image.write_bytes(b"image")
            with patch.object(uploads, "UPLOAD_DIR", Path(directory)):
                uploads.delete_image("/images/books/copertina.jpg")
                self.assertTrue(image.exists())
                uploads.delete_image("/uploads/copertina.jpg")
                self.assertFalse(image.exists())


if __name__ == "__main__":
    unittest.main()
