import tempfile
import unittest
from datetime import date
from pathlib import Path
from unittest.mock import patch

from sqlalchemy import create_engine, delete, select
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
    """Importazione del catalogo e gestione delle immagini associate."""

    def setUp(self):
        self.engine = create_engine("sqlite://")
        self.addCleanup(self.engine.dispose)
        Base.metadata.create_all(self.engine)
        self.sessions = sessionmaker(bind=self.engine)
        # Il seed usa un database isolato e dati in memoria al posto dei file JSON.
        session_patch = patch.object(catalog_seed, "SessionLocal", self.sessions)
        load_patch = patch.object(
            catalog_seed,
            "load",
            side_effect=lambda name: BOOKS if name == "books.json" else EVENTS,
        )
        session_patch.start()
        self.addCleanup(session_patch.stop)
        load_patch.start()
        self.addCleanup(load_patch.stop)

    def test_imports_images_for_new_books(self):
        """Il seed importa l'immagine dei libri nuovi."""
        catalog_seed.seed_catalog()
        with self.sessions() as db:
            book = db.scalar(select(Book))
            self.assertEqual(book.image_url, BOOKS[0]["image"])

    def test_imports_images_for_new_events(self):
        """Il seed importa l'immagine degli eventi nuovi."""
        catalog_seed.seed_catalog()
        with self.sessions() as db:
            event = db.scalar(select(Event))
            self.assertEqual(event.image_url, EVENTS[0]["image"])

    def test_existing_catalog_is_not_overwritten(self):
        """Un catalogo già presente non viene sovrascritto dal seed."""
        with self.sessions() as db:
            db.add_all([
                Book(title="Libro", author="Autore", image_url=None),
                Event(
                    title="Evento",
                    event_date=date(2029, 1, 1),
                    event_time="16:00",
                    location="Biblioteca",
                    total_seats=10,
                    available_seats=10,
                ),
            ])
            db.commit()
        catalog_seed.seed_catalog()
        with self.sessions() as db:
            book = db.scalar(select(Book))
            event = db.scalar(select(Event))
            self.assertIsNone(book.image_url)
            self.assertIsNone(event.image_url)
            self.assertEqual(event.event_date, date(2029, 1, 1))

    def test_restarts_do_not_overwrite_or_recreate_catalog(self):
        """Riavviare il seed non sovrascrive né ricrea il catalogo, anche se svuotato di proposito."""
        # Dopo il primo seed, anche un catalogo svuotato intenzionalmente va rispettato.
        catalog_seed.seed_catalog()
        with self.sessions() as db:
            event = db.scalar(select(Event))
            event.event_date = date(2029, 1, 1)
            event.image_url = None
            db.commit()
        catalog_seed.seed_catalog()
        with self.sessions() as db:
            event = db.scalar(select(Event))
            self.assertEqual(event.event_date, date(2029, 1, 1))
            self.assertIsNone(event.image_url)
            db.execute(delete(Book))
            db.execute(delete(Event))
            db.commit()
        catalog_seed.seed_catalog()
        with self.sessions() as db:
            self.assertIsNone(db.scalar(select(Book)))
            self.assertIsNone(db.scalar(select(Event)))

    def test_missing_json_fails_and_can_be_retried(self):
        """Se il file JSON manca il seed fallisce, e al tentativo successivo riesce."""
        with patch.object(catalog_seed, "load", side_effect=FileNotFoundError("books.json")):
            with self.assertRaises(FileNotFoundError):
                catalog_seed.seed_catalog()
        catalog_seed.seed_catalog()
        with self.sessions() as db:
            self.assertIsNotNone(db.scalar(select(Book)))

    def test_public_image_does_not_delete_an_uploaded_file_with_same_name(self):
        """Eliminare un'immagine del catalogo non cancella un upload con lo stesso nome."""
        # Un'immagine del catalogo non deve cancellare un upload omonimo.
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
