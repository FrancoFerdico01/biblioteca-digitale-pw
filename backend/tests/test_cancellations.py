import unittest
from datetime import date, datetime, timezone

from fastapi import HTTPException
from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker

from app.database import Base
from app.models import Book, Event, EventBooking, Loan, User
from app.routers.events import cancel_booking
from app.routers.loans import cancel_loan


class CancellationTest(unittest.TestCase):
    """Annullamento di prestiti e prenotazioni e ripristino delle disponibilità."""

    def setUp(self):
        self.engine = create_engine("sqlite://")
        self.addCleanup(self.engine.dispose)
        Base.metadata.create_all(self.engine)
        self.sessions = sessionmaker(bind=self.engine)
        with self.sessions() as db:
            # Il proprietario ha un prestito attivo e un posto prenotato.
            owner = User(first_name="A", last_name="B", email="a@x.it", hashed_password="x")
            other = User(first_name="C", last_name="D", email="c@x.it", hashed_password="x")
            book = Book(title="Libro", author="Autore", total_copies=2, available_copies=1)
            event = Event(
                title="Evento",
                event_date=date(2030, 1, 1),
                event_time="16:00",
                location="Biblioteca",
                total_seats=10,
                available_seats=9,
            )
            db.add_all([owner, other, book, event])
            db.flush()
            self.owner_id, self.other_id = owner.id, other.id
            self.book_id, self.event_id = book.id, event.id
            db.add(Loan(
                user_id=owner.id,
                book_id=book.id,
                start_date=date(2030, 1, 1),
                due_date=date(2030, 2, 1),
            ))
            db.add(EventBooking(user_id=owner.id, event_id=event.id, seats=1))
            db.commit()
            self.loan_id = db.scalar(select(Loan.id))
            self.booking_id = db.scalar(select(EventBooking.id))

    def test_cancel_loan_deletes_it_and_restores_copy(self):
        with self.sessions() as db:
            cancel_loan(self.loan_id, db=db, current_user=db.get(User, self.owner_id))
        with self.sessions() as db:
            self.assertIsNone(db.get(Loan, self.loan_id))
            self.assertEqual(db.get(Book, self.book_id).available_copies, 2)

    def test_cannot_cancel_another_users_loan(self):
        with self.sessions() as db:
            with self.assertRaises(HTTPException) as ctx:
                cancel_loan(self.loan_id, db=db, current_user=db.get(User, self.other_id))
            self.assertEqual(ctx.exception.status_code, 404)
        with self.sessions() as db:
            self.assertIsNotNone(db.get(Loan, self.loan_id))
            self.assertEqual(db.get(Book, self.book_id).available_copies, 1)

    def test_cannot_cancel_returned_loan(self):
        # Una copia già restituita non deve essere conteggiata una seconda volta.
        with self.sessions() as db:
            db.get(Loan, self.loan_id).returned_at = datetime.now(timezone.utc)
            db.commit()
        with self.sessions() as db:
            with self.assertRaises(HTTPException) as ctx:
                cancel_loan(self.loan_id, db=db, current_user=db.get(User, self.owner_id))
            self.assertEqual(ctx.exception.status_code, 409)
            self.assertEqual(db.get(Book, self.book_id).available_copies, 1)

    def test_cancel_booking_deletes_it_and_restores_seat(self):
        with self.sessions() as db:
            cancel_booking(self.booking_id, db=db, current_user=db.get(User, self.owner_id))
        with self.sessions() as db:
            self.assertIsNone(db.get(EventBooking, self.booking_id))
            self.assertEqual(db.get(Event, self.event_id).available_seats, 10)

    def test_cannot_cancel_another_users_booking(self):
        with self.sessions() as db:
            with self.assertRaises(HTTPException) as ctx:
                cancel_booking(self.booking_id, db=db, current_user=db.get(User, self.other_id))
            self.assertEqual(ctx.exception.status_code, 404)
        with self.sessions() as db:
            self.assertIsNotNone(db.get(EventBooking, self.booking_id))
            self.assertEqual(db.get(Event, self.event_id).available_seats, 9)

    def test_admin_can_cancel_any_loan_and_booking(self):
        with self.sessions() as db:
            admin = User(
                first_name="Admin", last_name="X", email="admin@x.it",
                hashed_password="x", is_admin=True,
            )
            db.add(admin)
            db.commit()
            admin_id = admin.id
        with self.sessions() as db:
            cancel_loan(self.loan_id, db=db, current_user=db.get(User, admin_id))
            cancel_booking(self.booking_id, db=db, current_user=db.get(User, admin_id))
        with self.sessions() as db:
            self.assertIsNone(db.get(Loan, self.loan_id))
            self.assertIsNone(db.get(EventBooking, self.booking_id))
            self.assertEqual(db.get(Book, self.book_id).available_copies, 2)
            self.assertEqual(db.get(Event, self.event_id).available_seats, 10)


if __name__ == "__main__":
    unittest.main()
