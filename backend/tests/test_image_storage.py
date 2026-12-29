import asyncio
import json
import os
import subprocess
import sys
import tempfile
import unittest
from datetime import date, timedelta
from io import BytesIO
from pathlib import Path
from unittest.mock import patch

from fastapi import FastAPI, UploadFile
from fastapi.staticfiles import StaticFiles
from sqlalchemy import create_engine, func, select
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app import uploads
from app.database import Base, get_db
from app.dependencies import get_current_admin
from app.models import Book, Event, EventBooking, UploadedImage, User
from app.routers.books import router as books_router
from app.routers.events import purge_expired_events, router as events_router


class ImageStorageTest(unittest.TestCase):
    """Immagini persistenti in produzione, senza usare il database reale."""

    def setUp(self):
        # Le richieste condividono lo stesso database in memoria, anche tra thread.
        self.engine = create_engine(
            "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
        )
        self.addCleanup(self.engine.dispose)
        Base.metadata.create_all(self.engine)
        self.sessions = sessionmaker(bind=self.engine)
        self.directory = tempfile.TemporaryDirectory()
        self.addCleanup(self.directory.cleanup)
        # Simulo la produzione senza scrivere nel database o nella cartella reali.
        environment = patch.dict(os.environ, {"APP_ENV": "production"})
        upload_dir = patch.object(uploads, "UPLOAD_DIR", Path(self.directory.name))
        environment.start()
        upload_dir.start()
        self.addCleanup(environment.stop)
        self.addCleanup(upload_dir.stop)

        self.app = FastAPI()
        self.app.include_router(books_router)
        self.app.include_router(events_router)
        self.app.include_router(uploads.router)

        def test_db():
            with self.sessions() as db:
                yield db

        # Le route usano la sessione di prova e non richiedono un login reale.
        self.app.dependency_overrides[get_db] = test_db
        self.app.dependency_overrides[get_current_admin] = lambda: None

    async def request(self, method, path, body=b"", content_type=None):
        # Invio la richiesta direttamente all'app ASGI, senza avviare un server.
        headers = []
        if content_type:
            headers.append((b"content-type", content_type.encode()))
        scope = {
            "type": "http",
            "asgi": {"version": "3.0", "spec_version": "2.4"},
            "http_version": "1.1",
            "method": method,
            "scheme": "http",
            "path": path,
            "raw_path": path.encode(),
            "query_string": b"",
            "root_path": "",
            "headers": headers,
            "client": ("127.0.0.1", 12345),
            "server": ("test", 80),
        }
        messages = []

        async def receive():
            return {"type": "http.request", "body": body, "more_body": False}

        async def send(message):
            messages.append(message)

        await self.app(scope, receive, send)
        start = next(m for m in messages if m["type"] == "http.response.start")
        content = b"".join(m.get("body", b"") for m in messages if m["type"] == "http.response.body")
        return start["status"], dict(start["headers"]), content

    def create_with_image(self, path, fields, content=b"test image", filename="foto.png"):
        # Ricostruisco il multipart inviato dal form con campi e file.
        boundary = "biblioteca-test"
        parts = []
        for name, value in fields.items():
            parts.append(
                f'--{boundary}\r\nContent-Disposition: form-data; name="{name}"\r\n\r\n{value}\r\n'.encode()
            )
        parts.append(
            f'--{boundary}\r\nContent-Disposition: form-data; name="image"; filename="{filename}"\r\n'
            "Content-Type: image/png\r\n\r\n".encode() + content + b"\r\n"
        )
        parts.append(f"--{boundary}--\r\n".encode())
        status, _, body = asyncio.run(self.request(
            "POST", path, b"".join(parts), f"multipart/form-data; boundary={boundary}"
        ))
        return status, json.loads(body)

    def test_book_and_event_images_survive_new_sessions_and_are_deleted(self):
        """Le immagini di libri ed eventi restano disponibili tra sessioni diverse e sono eliminate con la risorsa."""
        requests = (
            ("/books", {"title": "Libro", "author": "Autore", "total_copies": 1}),
            ("/events", {
                "title": "Evento",
                "event_date": (date.today() + timedelta(days=1)).isoformat(),
                "event_time": "12:00",
                "location": "Sala",
                "total_seats": 1,
            }),
        )
        for path, data in requests:
            with self.subTest(path=path):
                image = b"\x89PNG\r\n\x1a\nimmagine"
                status, result = self.create_with_image(path, data, image)
                self.assertEqual(status, 201)
                image_url = result["image_url"]
                # In produzione l'immagine non deve finire sul disco locale.
                self.assertFalse((Path(self.directory.name) / image_url.rsplit("/", 1)[-1]).exists())

                status, headers, body = asyncio.run(self.request("GET", image_url))
                self.assertEqual((status, body), (200, image))
                self.assertEqual(headers[b"content-type"], b"image/png")
                self.assertEqual(headers[b"x-content-type-options"], b"nosniff")
                status, headers, body = asyncio.run(self.request("HEAD", image_url))
                self.assertEqual((status, body), (200, b""))
                self.assertEqual(int(headers[b"content-length"]), len(image))

                status, _, _ = asyncio.run(self.request("DELETE", f"{path}/{result['id']}"))
                self.assertEqual(status, 204)
                status, _, _ = asyncio.run(self.request("GET", image_url))
                self.assertEqual(status, 404)
                with self.sessions() as db:
                    self.assertIsNone(db.get(UploadedImage, image_url.rsplit("/", 1)[-1]))

    def test_upload_and_deletion_follow_database_transaction(self):
        """Caricamento e cancellazione dell'immagine seguono la transazione del database (rollback incluso)."""
        with self.sessions() as db:
            # Un rollback deve annullare sia il caricamento sia la cancellazione.
            image_url = uploads.save_image(UploadFile(filename="foto.jpg", file=BytesIO(b"image")), db)
            db.flush()
            filename = image_url.rsplit("/", 1)[-1]
            db.rollback()
            self.assertIsNone(db.get(UploadedImage, filename))

            db.add(UploadedImage(filename=filename, content=b"image"))
            db.commit()
            uploads.delete_image_record(image_url, db)
            db.rollback()
            self.assertIsNotNone(db.get(UploadedImage, filename))

    def test_image_remains_available_after_database_reconnection(self):
        """Un'immagine caricata resta leggibile dopo aver chiuso e riaperto la connessione al database."""
        # Uso un file temporaneo per chiudere e riaprire davvero la connessione.
        database_path = Path(self.directory.name) / "test.db"
        engine = create_engine(f"sqlite:///{database_path}", connect_args={"check_same_thread": False})
        Base.metadata.create_all(engine)
        sessions = sessionmaker(bind=engine)
        with sessions() as db:
            image_url = uploads.save_image(
                UploadFile(filename="foto.jpg", file=BytesIO(b"persistente")), db
            )
            db.commit()
        engine.dispose()

        reopened = create_engine(f"sqlite:///{database_path}", connect_args={"check_same_thread": False})
        self.addCleanup(reopened.dispose)
        sessions = sessionmaker(bind=reopened)

        def reopened_db():
            with sessions() as db:
                yield db

        self.app.dependency_overrides[get_db] = reopened_db
        status, _, body = asyncio.run(self.request("GET", image_url))
        self.assertEqual((status, body), (200, b"persistente"))

    def test_local_upload_is_still_saved_and_served_from_disk(self):
        """In sviluppo le immagini restano su disco e non vengono salvate nel database."""
        with patch.dict(os.environ, {"APP_ENV": "development"}):
            with self.sessions() as db:
                image_url = uploads.save_image(
                    UploadFile(filename="foto.jpg", file=BytesIO(b"local")), db
                )
                db.commit()
                self.assertEqual(db.scalar(select(func.count(UploadedImage.filename))), 0)
            self.assertEqual(
                (Path(self.directory.name) / image_url.rsplit("/", 1)[-1]).read_bytes(),
                b"local",
            )
            local_app = FastAPI()
            local_app.mount("/uploads", StaticFiles(directory=self.directory.name), name="uploads")
            self.app = local_app
            status, _, body = asyncio.run(self.request("GET", image_url))
            self.assertEqual((status, body), (200, b"local"))

    def test_booked_event_and_its_image_are_not_deleted(self):
        """Un evento con prenotazioni e la sua immagine non possono essere eliminati (409)."""
        filename = "c" * 32 + ".jpg"
        with self.sessions() as db:
            user = User(first_name="Mario", last_name="Rossi", email="test@example.com", hashed_password="hash")
            event = Event(
                title="Evento",
                event_date=date.today() + timedelta(days=1),
                event_time="12:00",
                location="Sala",
                image_url=f"/uploads/{filename}",
                total_seats=1,
                available_seats=0,
            )
            db.add_all([user, event, UploadedImage(filename=filename, content=b"image")])
            db.flush()
            db.add(EventBooking(user_id=user.id, event_id=event.id, seats=1))
            db.commit()
            event_id = event.id
        status, _, _ = asyncio.run(self.request("DELETE", f"/events/{event_id}"))
        self.assertEqual(status, 409)
        with self.sessions() as db:
            self.assertIsNotNone(db.get(Event, event_id))
            self.assertIsNotNone(db.get(UploadedImage, filename))

    def test_expired_event_removes_its_database_image(self):
        """Alla scadenza dell'evento viene eliminata anche l'immagine salvata nel database."""
        filename = "a" * 32 + ".jpg"
        with self.sessions() as db:
            db.add(UploadedImage(filename=filename, content=b"image"))
            db.add(Event(
                title="Passato",
                event_date=date.today() - timedelta(days=1),
                event_time="12:00",
                location="Sala",
                image_url=f"/uploads/{filename}",
                total_seats=1,
                available_seats=1,
            ))
            db.commit()
            purge_expired_events(db=db)
        with self.sessions() as db:
            self.assertIsNone(db.get(UploadedImage, filename))
            self.assertEqual(db.scalar(select(func.count(Event.id))), 0)

    def test_invalid_images_are_rejected_without_creating_book(self):
        """Un file non immagine o troppo grande viene rifiutato (400) senza creare il libro."""
        fields = {"title": "Libro", "author": "Autore", "total_copies": 1}
        for content, filename in ((b"x", "foto.txt"), (b"x" * (uploads.MAX_IMAGE_BYTES + 1), "foto.jpg")):
            with self.subTest(filename=filename):
                status, _ = self.create_with_image("/books", fields, content, filename)
                self.assertEqual(status, 400)
        with self.sessions() as db:
            self.assertEqual(db.scalar(select(func.count(Book.id))), 0)
            self.assertEqual(db.scalar(select(func.count(UploadedImage.filename))), 0)

    def test_legacy_file_can_be_read_but_missing_files_return_404(self):
        """I file caricati in passato su disco restano leggibili; quelli mancanti danno 404."""
        # I vecchi upload su disco restano leggibili finché il file esiste.
        filename = "b" * 32 + ".jpg"
        (Path(self.directory.name) / filename).write_bytes(b"legacy")
        status, _, body = asyncio.run(self.request("GET", f"/uploads/{filename}"))
        self.assertEqual((status, body), (200, b"legacy"))
        status, _, _ = asyncio.run(self.request("GET", "/uploads/not-found.jpg"))
        self.assertEqual(status, 404)

    def test_application_registers_database_route_in_production(self):
        """In produzione l'applicazione registra la tabella e la route delle immagini all'avvio."""
        environment = os.environ.copy()
        environment.update({
            "APP_ENV": "development",
            "DATABASE_URL": f"sqlite:///{Path(self.directory.name) / 'startup.db'}",
            "ADMIN_EMAIL": "",
            "ADMIN_PASSWORD": "",
        })
        # SQLite è isolato: la modalità produzione viene attivata dopo la configurazione del database.
        script = (
            "import os; import app.database; "
            "os.environ['APP_ENV'] = 'production'; "
            "import app.main; "
            "from sqlalchemy import inspect; "
            "assert inspect(app.database.engine).has_table('uploaded_images'); "
            "assert {'get', 'head'}.issubset("
            "app.main.app.openapi()['paths']['/uploads/{filename}'])"
        )
        result = subprocess.run(
            [sys.executable, "-c", script],
            cwd=Path(__file__).resolve().parents[1],
            env=environment,
            capture_output=True,
            text=True,
        )
        self.assertEqual(result.returncode, 0, result.stderr)


if __name__ == "__main__":
    unittest.main()
