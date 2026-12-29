import asyncio
import json
import unittest
from datetime import date, timedelta
from urllib.parse import urlencode

from fastapi import FastAPI
from sqlalchemy import create_engine, func, select
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database import Base, get_db
from app.dependencies import get_current_admin
from app.models import Book, Event
from app.routers.books import router as books_router
from app.routers.events import router as events_router


class CreationValidationTest(unittest.TestCase):
    """Limiti delle richieste di creazione di eventi e libri."""

    def setUp(self):
        self.engine = create_engine(
            "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
        )
        self.addCleanup(self.engine.dispose)
        Base.metadata.create_all(self.engine)
        self.sessions = sessionmaker(bind=self.engine)
        self.app = FastAPI()
        self.app.include_router(events_router)
        self.app.include_router(books_router)

        def test_db():
            with self.sessions() as db:
                yield db

        self.app.dependency_overrides[get_db] = test_db
        self.app.dependency_overrides[get_current_admin] = lambda: None

    async def _create(self, path, data):
        body = urlencode(data).encode()
        scope = {
            "type": "http",
            "asgi": {"version": "3.0", "spec_version": "2.3"},
            "http_version": "1.1",
            "method": "POST",
            "scheme": "http",
            "path": path,
            "raw_path": path.encode(),
            "query_string": b"",
            "root_path": "",
            "headers": [(b"content-type", b"application/x-www-form-urlencoded")],
            "client": ("127.0.0.1", 12345),
            "server": ("test", 80),
        }
        messages = []

        async def receive():
            return {"type": "http.request", "body": body, "more_body": False}

        async def send(message):
            messages.append(message)

        await self.app(scope, receive, send)
        status = next(
            message["status"]
            for message in messages
            if message["type"] == "http.response.start"
        )
        response_body = b"".join(
            message.get("body", b"")
            for message in messages
            if message["type"] == "http.response.body"
        )
        return status, json.loads(response_body)

    def test_event_seat_limits(self):
        """Il numero di posti dell'evento è accettato solo tra 1 e 100."""
        for seats, expected_status in ((0, 422), (1, 201), (100, 201), (101, 422)):
            with self.subTest(seats=seats):
                status, response = asyncio.run(self._create("/events", {
                    "title": "Evento",
                    "event_date": (date.today() + timedelta(days=1)).isoformat(),
                    "event_time": "12:00",
                    "location": "Sala",
                    "total_seats": seats,
                }))
                self.assertEqual(status, expected_status)
                if expected_status == 201:
                    self.assertEqual(response["total_seats"], seats)
                    self.assertEqual(response["available_seats"], seats)
                else:
                    self.assertEqual(response["detail"][0]["loc"][-1], "total_seats")
        with self.sessions() as db:
            self.assertEqual(db.scalar(select(func.count(Event.id))), 2)

    def test_book_copy_limits(self):
        """Il numero di copie del libro è accettato solo tra 1 e 30."""
        for copies, expected_status in ((0, 422), (1, 201), (30, 201), (31, 422)):
            with self.subTest(copies=copies):
                status, response = asyncio.run(self._create("/books", {
                    "title": "Libro",
                    "author": "Autore",
                    "total_copies": copies,
                }))
                self.assertEqual(status, expected_status)
                if expected_status == 201:
                    self.assertEqual(response["total_copies"], copies)
                    self.assertEqual(response["available_copies"], copies)
                else:
                    self.assertEqual(response["detail"][0]["loc"][-1], "total_copies")
        with self.sessions() as db:
            self.assertEqual(db.scalar(select(func.count(Book.id))), 2)

    def test_description_length_limits(self):
        """La descrizione è accettata fino a 2000 caratteri e rifiutata oltre tale limite."""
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
            for length, expected_status in ((2000, 201), (2001, 422)):
                with self.subTest(path=path, length=length):
                    description = "📚" * length
                    status, response = asyncio.run(
                        self._create(path, {**data, "description": description})
                    )
                    self.assertEqual(status, expected_status)
                    if status == 201:
                        self.assertEqual(response["description"], description)
                    else:
                        self.assertEqual(response["detail"][0]["loc"][-1], "description")

    def test_description_newlines_count_as_one_character(self):
        """Ogni a capo (\\r\\n) conta come un solo carattere e viene salvato come \\n."""
        description = "a" * 1000 + "\r\n" + "b" * 999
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
                status, response = asyncio.run(
                    self._create(path, {**data, "description": description})
                )
                self.assertEqual(status, 201)
                self.assertEqual(response["description"], description.replace("\r\n", "\n"))
