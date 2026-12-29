import unittest
from datetime import date, timedelta

from fastapi import HTTPException
from sqlalchemy import create_engine, func, select
from sqlalchemy.orm import sessionmaker

from app.database import Base
from app.models import Book, Event, EventBooking, Loan, Review, User
from app.routers.events import book_event, list_events, purge_expired_events
from app.routers.reviews import (
    approve_review,
    approved_reviews,
    create_review,
    delete_review,
    list_public_reviews,
    update_review,
)
from app.schemas import ReviewCreate, ReviewUpdate


class ReviewTest(unittest.TestCase):
    """Requisiti, moderazione e visibilità di recensioni e feedback."""

    def setUp(self):
        self.engine = create_engine("sqlite://")
        self.addCleanup(self.engine.dispose)
        Base.metadata.create_all(self.engine)
        self.sessions = sessionmaker(bind=self.engine)
        with self.sessions() as db:
            reader = User(first_name="Ada", last_name="Lovelace", email="ada@x.it", hashed_password="x")
            stranger = User(first_name="Bob", last_name="Smith", email="bob@x.it", hashed_password="x")
            admin = User(
                first_name="Admin", last_name="X", email="admin@x.it",
                hashed_password="x", is_admin=True,
            )
            book = Book(title="Libro", author="Autore", total_copies=2, available_copies=1)
            past_event = Event(
                title="Passato", event_date=date(2020, 1, 1), event_time="16:00",
                location="Biblioteca", total_seats=10, available_seats=9,
            )
            # La data relativa mantiene l'evento futuro anche negli anni successivi.
            future_event = Event(
                title="Futuro", event_date=date.today() + timedelta(days=365),
                event_time="16:00", location="Biblioteca",
                total_seats=10, available_seats=10,
            )
            db.add_all([reader, stranger, admin, book, past_event, future_event])
            db.flush()
            db.add(Loan(
                user_id=reader.id, book_id=book.id,
                start_date=date(2030, 1, 1), due_date=date(2030, 2, 1),
            ))
            db.add(EventBooking(user_id=reader.id, event_id=past_event.id, seats=1))
            db.commit()
            self.reader_id, self.stranger_id, self.admin_id = reader.id, stranger.id, admin.id
            self.book_id, self.past_id, self.future_id = book.id, past_event.id, future_event.id

    def _user(self, db, user_id):
        return db.get(User, user_id)

    def _create(self, user_id, kind, target_id, rating=5, comment="Bello"):
        with self.sessions() as db:
            return create_review(
                ReviewCreate(kind=kind, target_id=target_id, rating=rating, comment=comment),
                db=db, current_user=self._user(db, user_id),
            )

    def _expect_error(self, status_code, func, *args, **kwargs):
        with self.assertRaises(HTTPException) as ctx:
            func(*args, **kwargs)
        self.assertEqual(ctx.exception.status_code, status_code)

    def test_book_review_requires_a_loan_and_starts_pending(self):
        """Una recensione di un libro richiede un prestito, parte in stato "pending" ed è vietata agli altri utenti."""
        review = self._create(self.reader_id, "book", self.book_id)
        self.assertEqual(review.status, "pending")
        self.assertEqual(review.target_title, "Libro")
        with self.sessions() as db:
            self._expect_error(
                403, create_review,
                ReviewCreate(kind="book", target_id=self.book_id, rating=4, comment="x"),
                db=db, current_user=self._user(db, self.stranger_id),
            )

    def test_duplicate_review_is_rejected(self):
        """Non si può lasciare una seconda recensione dello stesso libro (409)."""
        self._create(self.reader_id, "book", self.book_id)
        with self.sessions() as db:
            self._expect_error(
                409, create_review,
                ReviewCreate(kind="book", target_id=self.book_id, rating=3, comment="x"),
                db=db, current_user=self._user(db, self.reader_id),
            )

    def test_event_review_requires_past_event_and_booking(self):
        """Una recensione di evento richiede un evento passato a cui si è partecipato (403 altrimenti)."""
        self._create(self.reader_id, "event", self.past_id)
        with self.sessions() as db:
            self._expect_error(
                403, create_review,
                ReviewCreate(kind="event", target_id=self.future_id, rating=4, comment="x"),
                db=db, current_user=self._user(db, self.reader_id),
            )
            self._expect_error(
                403, create_review,
                ReviewCreate(kind="event", target_id=self.past_id, rating=4, comment="x"),
                db=db, current_user=self._user(db, self.stranger_id),
            )

    def test_site_review_must_not_have_target(self):
        """Una recensione del sito non può avere un target_id (400)."""
        with self.sessions() as db:
            self._expect_error(
                400, create_review,
                ReviewCreate(kind="site", target_id=self.book_id, rating=4, comment="x"),
                db=db, current_user=self._user(db, self.reader_id),
            )

    def test_editing_sends_review_back_to_pending_and_approval_publishes_site_review(self):
        """Modificare una recensione approvata la riporta in attesa e l'approvazione la pubblica."""
        review = self._create(self.reader_id, "site", None)
        with self.sessions() as db:
            approve_review(review.id, db=db, _admin=self._user(db, self.admin_id))
        with self.sessions() as db:
            self.assertEqual(len(list_public_reviews(db=db)), 1)
            update_review(
                review.id, ReviewUpdate(rating=2, comment="Cambiato"),
                db=db, current_user=self._user(db, self.reader_id),
            )
        with self.sessions() as db:
            self.assertEqual(list_public_reviews(db=db), [])
            self.assertEqual(db.scalar(select(Review.status)), "pending")

    def test_admin_deletes_approved_review_and_it_leaves_public_list(self):
        """Eliminando una recensione approvata, questa scompare dall'elenco pubblico."""
        review = self._create(self.reader_id, "site", None)
        with self.sessions() as db:
            approve_review(review.id, db=db, _admin=self._user(db, self.admin_id))
        with self.sessions() as db:
            self.assertEqual(len(approved_reviews(db=db, _admin=self._user(db, self.admin_id))), 1)
            delete_review(review.id, db=db, _admin=self._user(db, self.admin_id))
        with self.sessions() as db:
            self.assertEqual(list_public_reviews(db=db), [])
            self.assertEqual(db.scalar(select(func.count(Review.id))), 0)

    def test_approved_review_with_missing_author_remains_visible(self):
        # Le recensioni conservano un autore sostitutivo se l'utente non è disponibile.
        review = self._create(self.reader_id, "site", None)
        with self.sessions() as db:
            approve_review(review.id, db=db, _admin=self._user(db, self.admin_id))
            db.delete(self._user(db, self.reader_id))
            db.commit()
        with self.sessions() as db:
            public = list_public_reviews(db=db)
            approved = approved_reviews(db=db, _admin=self._user(db, self.admin_id))
            self.assertEqual(len(public), 1)
            self.assertEqual(public[0].author_name, "Autore non disponibile")
            self.assertEqual(approved[0].author_name, "Autore non disponibile")

    def test_past_event_with_bookings_is_kept_but_hidden_and_unbookable(self):
        """Un evento passato con prenotazioni resta nel database ma non appare in elenco e non è prenotabile (409)."""
        with self.sessions() as db:
            purge_expired_events(db=db)
        with self.sessions() as db:
            self.assertIsNotNone(db.get(Event, self.past_id))
            self.assertEqual([event.id for event in list_events(db=db)], [self.future_id])
            self._expect_error(
                409, book_event, self.past_id,
                db=db, current_user=self._user(db, self.stranger_id),
            )

    def test_past_event_without_bookings_is_purged(self):
        """Un evento passato senza prenotazioni viene eliminato dalla pulizia."""
        with self.sessions() as db:
            orphan = Event(
                title="Vuoto", event_date=date(2020, 1, 1), event_time="10:00",
                location="Biblioteca", total_seats=5, available_seats=5,
            )
            db.add(orphan)
            db.commit()
            orphan_id = orphan.id
        with self.sessions() as db:
            purge_expired_events(db=db)
        with self.sessions() as db:
            self.assertIsNone(db.get(Event, orphan_id))


if __name__ == "__main__":
    unittest.main()
