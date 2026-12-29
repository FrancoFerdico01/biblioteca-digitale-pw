import unittest
from datetime import date, datetime

from fastapi import HTTPException
from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker

from app.database import Base
from app.models import Book, Event, EventBooking, Loan, Review, User
from app.routers.users import delete_my_account, delete_user


class UserDeletionTest(unittest.TestCase):
    """Vincoli sulla rimozione degli utenti."""

    def setUp(self):
        self.engine = create_engine("sqlite://")
        self.addCleanup(self.engine.dispose)
        Base.metadata.create_all(self.engine)
        self.sessions = sessionmaker(bind=self.engine)
        with self.sessions() as db:
            # Un amministratore, un utente libero e uno con prestito attivo.
            admin = User(
                first_name="Admin", last_name="X", email="admin@x.it",
                hashed_password="x", is_admin=True,
            )
            free = User(first_name="Libero", last_name="Y", email="free@x.it", hashed_password="x")
            borrower = User(first_name="Prestito", last_name="Z", email="loan@x.it", hashed_password="x")
            book = Book(title="Libro", author="Autore", total_copies=1, available_copies=0)
            db.add_all([admin, free, borrower, book])
            db.flush()
            self.admin_id, self.free_id, self.borrower_id = admin.id, free.id, borrower.id
            db.add(Loan(
                user_id=borrower.id,
                book_id=book.id,
                start_date=date(2030, 1, 1),
                due_date=date(2030, 2, 1),
            ))
            db.commit()

    def test_deletes_user_without_loans_or_bookings(self):
        """Un utente senza prestiti né prenotazioni può essere eliminato."""
        with self.sessions() as db:
            delete_user(self.free_id, db=db, _admin=None)
        with self.sessions() as db:
            self.assertIsNone(db.get(User, self.free_id))

    def test_cannot_delete_user_with_active_loan(self):
        """Un utente con un prestito attivo non può essere eliminato (409)."""
        with self.sessions() as db:
            with self.assertRaises(HTTPException) as ctx:
                delete_user(self.borrower_id, db=db, _admin=None)
            self.assertEqual(ctx.exception.status_code, 409)
        with self.sessions() as db:
            self.assertIsNotNone(db.get(User, self.borrower_id))
            self.assertIsNotNone(db.scalar(select(Loan.id)))

    def test_admin_can_delete_user_with_confirmed_returned_loan_and_review(self):
        """Un admin può eliminare un utente con prestito restituito e ricevuto, eliminando anche recensioni e prestiti."""
        with self.sessions() as db:
            loan = db.scalar(select(Loan).where(Loan.user_id == self.borrower_id))
            loan.returned_at = datetime(2030, 1, 20)
            loan.received_at = datetime(2030, 1, 21)
            db.add(Review(
                user_id=self.borrower_id, kind="site", rating=5,
                comment="Ottimo", status="approved",
            ))
            db.commit()
        with self.sessions() as db:
            delete_user(self.borrower_id, db=db, _admin=None)
        with self.sessions() as db:
            self.assertIsNone(db.get(User, self.borrower_id))
            self.assertIsNone(db.scalar(select(Loan.id)))
            self.assertIsNone(db.scalar(select(Review.id)))

    def test_admin_cannot_delete_user_until_receipt_confirmed(self):
        """Finché la restituzione non è confermata dall'admin, l'utente non può essere eliminato (409)."""
        with self.sessions() as db:
            loan = db.scalar(select(Loan).where(Loan.user_id == self.borrower_id))
            loan.cancelled_at = datetime(2030, 1, 20)
            loan.returned_at = datetime(2030, 1, 20)
            db.commit()
        with self.sessions() as db:
            with self.assertRaises(HTTPException) as ctx:
                delete_user(self.borrower_id, db=db, _admin=None)
            self.assertEqual(ctx.exception.status_code, 409)
        with self.sessions() as db:
            self.assertIsNotNone(db.get(User, self.borrower_id))

    def test_cannot_delete_admin_account(self):
        """Un account amministratore non può essere eliminato tramite delete_user (404)."""
        with self.sessions() as db:
            with self.assertRaises(HTTPException) as ctx:
                delete_user(self.admin_id, db=db, _admin=None)
            self.assertEqual(ctx.exception.status_code, 404)
        with self.sessions() as db:
            self.assertIsNotNone(db.get(User, self.admin_id))

    def test_user_cannot_delete_own_account_with_active_loan(self):
        """L'utente non può eliminare il proprio account con un prestito attivo e riceve un messaggio chiaro."""
        with self.sessions() as db:
            with self.assertRaises(HTTPException) as ctx:
                delete_my_account(db=db, current_user=db.get(User, self.borrower_id))
            self.assertEqual(ctx.exception.status_code, 409)
            self.assertIn("restituisci tutti i libri", ctx.exception.detail)
        with self.sessions() as db:
            self.assertIsNotNone(db.get(User, self.borrower_id))
            self.assertIsNotNone(db.scalar(select(Loan.id)))

    def test_user_cannot_delete_own_account_until_all_books_returned(self):
        """L'eliminazione è possibile solo dopo la restituzione di tutti i libri."""
        with self.sessions() as db:
            multi = User(first_name="Multi", last_name="W", email="multi@x.it", hashed_password="x")
            book_a = Book(title="A", author="Autore", total_copies=1, available_copies=1)
            book_b = Book(title="B", author="Autore", total_copies=1, available_copies=0)
            db.add_all([multi, book_a, book_b])
            db.flush()
            multi_id = multi.id
            db.add_all([
                Loan(user_id=multi_id, book_id=book_a.id, start_date=date(2030, 1, 1),
                     due_date=date(2030, 2, 1), returned_at=datetime(2030, 1, 10)),
                Loan(user_id=multi_id, book_id=book_b.id, start_date=date(2030, 1, 1),
                     due_date=date(2030, 2, 1)),
            ])
            db.commit()
        with self.sessions() as db:
            with self.assertRaises(HTTPException) as ctx:
                delete_my_account(db=db, current_user=db.get(User, multi_id))
            self.assertEqual(ctx.exception.status_code, 409)
        with self.sessions() as db:
            loan = db.scalar(select(Loan).where(Loan.user_id == multi_id, Loan.returned_at.is_(None)))
            loan.returned_at = datetime(2030, 1, 20)
            db.commit()
        with self.sessions() as db:
            delete_my_account(db=db, current_user=db.get(User, multi_id))
        with self.sessions() as db:
            self.assertIsNone(db.get(User, multi_id))

    def test_user_deletes_own_account_removing_bookings_and_returned_loans(self):
        """L'eliminazione dell'account rimuove le prenotazioni e i prestiti restituiti e libera i posti dell'evento."""
        with self.sessions() as db:
            event = Event(
                title="Incontro", event_date=date(2030, 3, 1), event_time="18:00",
                location="Sala", total_seats=10, available_seats=7,
            )
            book = db.scalar(select(Book))
            db.add(event)
            db.flush()
            db.add(EventBooking(user_id=self.free_id, event_id=event.id, seats=3))
            db.add(Loan(
                user_id=self.free_id, book_id=book.id, start_date=date(2029, 1, 1),
                due_date=date(2029, 2, 1), returned_at=datetime(2029, 1, 20),
            ))
            db.commit()
            event_id = event.id
        with self.sessions() as db:
            delete_my_account(db=db, current_user=db.get(User, self.free_id))
        with self.sessions() as db:
            self.assertIsNone(db.get(User, self.free_id))
            self.assertIsNone(db.scalar(select(EventBooking.id)))
            self.assertEqual(db.get(Event, event_id).available_seats, 10)
            self.assertEqual(db.scalars(select(Loan).where(Loan.user_id == self.free_id)).all(), [])

    def test_user_cannot_delete_account_while_receipt_pending(self):
        """Con una ricevuta di restituzione ancora in attesa, l'account non può essere eliminato (409)."""
        with self.sessions() as db:
            loan = db.scalar(select(Loan).where(Loan.user_id == self.borrower_id))
            loan.returned_at = datetime(2030, 1, 10)
            loan.cancelled_at = datetime(2030, 1, 10)
            db.commit()
        with self.sessions() as db:
            with self.assertRaises(HTTPException) as ctx:
                delete_my_account(db=db, current_user=db.get(User, self.borrower_id))
            self.assertEqual(ctx.exception.status_code, 409)
        with self.sessions() as db:
            loan = db.scalar(select(Loan).where(Loan.user_id == self.borrower_id))
            loan.received_at = datetime(2030, 1, 11)
            db.commit()
        with self.sessions() as db:
            delete_my_account(db=db, current_user=db.get(User, self.borrower_id))
        with self.sessions() as db:
            self.assertIsNone(db.get(User, self.borrower_id))

    def test_admin_cannot_delete_own_account(self):
        """Un admin non può eliminare il proprio account (403)."""
        with self.sessions() as db:
            with self.assertRaises(HTTPException) as ctx:
                delete_my_account(db=db, current_user=db.get(User, self.admin_id))
            self.assertEqual(ctx.exception.status_code, 403)
        with self.sessions() as db:
            self.assertIsNotNone(db.get(User, self.admin_id))


if __name__ == "__main__":
    unittest.main()
