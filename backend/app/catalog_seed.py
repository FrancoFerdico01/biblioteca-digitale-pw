"""Importa il catalogo JSON e aggiorna i dati di esempio all'avvio."""

import json
from datetime import date, datetime
from pathlib import Path

from sqlalchemy import func, select

from .database import SessionLocal
from .models import Book, Event

DATA_DIR = Path(__file__).resolve().parent.parent.parent / "frontend" / "src" / "data"


def fix_text(value: str) -> str:
    """Sostituisce il carattere rovinato (�) nel JSON con un trattino."""
    return value.replace("\ufffd", "-").replace("°", "-")


def load(name: str) -> list[dict]:
    return json.loads((DATA_DIR / name).read_text(encoding="utf-8"))


def to_24h(value: str) -> str:
    """Converte '4:00 PM' in '16:00'."""
    return datetime.strptime(value.strip(), "%I:%M %p").strftime("%H:%M")


def seed_catalog() -> str:
    books_file, events_file = DATA_DIR / "books.json", DATA_DIR / "events.json"
    if not (books_file.exists() and events_file.exists()):
        return "File JSON del catalogo non trovati: nessuna importazione."

    books = load("books.json")
    events = load("events.json")

    with SessionLocal() as db:
        already = db.scalar(select(func.count(Book.id))) or db.scalar(select(func.count(Event.id)))
        if already:
            books_by_title_author = {
                (book.title, book.author): book for book in db.scalars(select(Book)).all()
            }
            updated_books = 0
            for item in books:
                book = books_by_title_author.get((fix_text(item["title"]), fix_text(item["author"])))
                if book is not None and not book.image_url and item.get("image"):
                    book.image_url = item["image"]
                    updated_books += 1

            events_by_title = {
                event.title: event for event in db.scalars(select(Event)).all()
            }
            updated = 0
            updated_event_images = 0
            for item in events:
                event = events_by_title.get(fix_text(item["title"]))
                if event is not None:
                    event.event_date = date.fromisoformat(item["date"])
                    updated += 1
                    if not event.image_url and item.get("image"):
                        event.image_url = item["image"]
                        updated_event_images += 1
            if updated or updated_books or updated_event_images:
                db.commit()
            return (
                f"Aggiornate le date di {updated} eventi e le immagini di "
                f"{updated_books} libri e {updated_event_images} eventi dal JSON."
            )

        for item in books:
            copies = int(item["available_books"])
            db.add(
                Book(
                    title=fix_text(item["title"]),
                    author=fix_text(item["author"]),
                    image_url=item.get("image") or None,
                    genre=fix_text(item["genre"]),
                    pickup_location=fix_text(item["location"]),
                    total_copies=copies,
                    available_copies=copies,
                )
            )

        for item in events:
            seats = int(item["available_places"])
            db.add(
                Event(
                    title=fix_text(item["title"]),
                    description=fix_text(item["description"]),
                    event_date=date.fromisoformat(item["date"]),
                    event_time=to_24h(item["time"]),
                    location=fix_text(item["location"]),
                    image_url=item.get("image") or None,
                    total_seats=seats,
                    available_seats=seats,
                )
            )

        db.commit()
    return f"Importati {len(books)} libri e {len(events)} eventi."
