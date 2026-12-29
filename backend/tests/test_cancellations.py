import unittest
from datetime import date, datetime, timezone

from fastapi import HTTPException
from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker

from app.database import Base
from app.models import Book, Event, EventBooking, Loan, User
from app.routers.events import cancel_booking
from app.routers.loans import cancel_loan, confirm_loan_receipt, list_loans_to_return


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

    def test_user_cancel_keeps_loan_pending_receipt_and_copy_unavailable(self):
        """Annullamento dall'utente: il prestito resta in attesa di ricezione e la copia non torna libera."""
        with self.sessions() as db:
            cancel_loan(self.loan_id, db=db, current_user=db.get(User, self.owner_id))
        with self.sessions() as db:
            loan = db.get(Loan, self.loan_id)
            self.assertIsNotNone(loan.cancelled_at)
            self.assertIsNotNone(loan.returned_at)
            self.assertIsNone(loan.received_at)
            # La copia torna disponibile solo quando l'admin conferma la ricezione
            self.assertEqual(db.get(Book, self.book_id).available_copies, 1)

    # Negli altri test i parametri _admin sono None: la dipendenza di autorizzazione
    # viene saltata chiamando direttamente le funzioni del router.
    def test_admin_confirms_receipt_restores_copy_once(self):
        """La conferma di ricezione dell'admin restituisce la copia una sola volta."""
        with self.sessions() as db:
            cancel_loan(self.loan_id, db=db, current_user=db.get(User, self.owner_id))
        with self.sessions() as db:
            confirm_loan_receipt(self.loan_id, db=db, _admin=None)
        with self.sessions() as db:
            self.assertIsNotNone(db.get(Loan, self.loan_id).received_at)
            self.assertEqual(db.get(Book, self.book_id).available_copies, 2)
            with self.assertRaises(HTTPException) as ctx:
                confirm_loan_receipt(self.loan_id, db=db, _admin=None)
            self.assertEqual(ctx.exception.status_code, 409)
            self.assertEqual(db.get(Book, self.book_id).available_copies, 2)

    def test_cannot_confirm_receipt_of_loan_not_cancelled_by_user(self):
        """Non si può confermare la ricezione di un prestito non annullato dall'utente."""
        with self.sessions() as db:
            with self.assertRaises(HTTPException) as ctx:
                confirm_loan_receipt(self.loan_id, db=db, _admin=None)
            self.assertEqual(ctx.exception.status_code, 409)
            self.assertEqual(db.get(Book, self.book_id).available_copies, 1)

    def test_overdue_loan_is_to_return_until_admin_confirms_receipt(self):
        """Un prestito scaduto resta da restituire finché l'admin non ne conferma la ricezione."""
        with self.sessions() as db:
            db.get(Loan, self.loan_id).due_date = date(2000, 1, 1)
            db.commit()
        with self.sessions() as db:
            pending = list_loans_to_return(db=db, _admin=None)
            self.assertEqual([loan.id for loan in pending], [self.loan_id])
            # Scaduto ma non ancora consegnato: la copia non è disponibile
            self.assertEqual(db.get(Book, self.book_id).available_copies, 1)
        with self.sessions() as db:
            confirm_loan_receipt(self.loan_id, db=db, _admin=None)
        with self.sessions() as db:
            loan = db.get(Loan, self.loan_id)
            self.assertIsNotNone(loan.returned_at)
            self.assertIsNotNone(loan.received_at)
            self.assertEqual(db.get(Book, self.book_id).available_copies, 2)
            self.assertEqual(list_loans_to_return(db=db, _admin=None), [])

    def test_cannot_confirm_receipt_of_loan_still_within_term(self):
        """Un prestito ancora nel termine non è da restituire e non può essere confermato."""
        with self.sessions() as db:
            self.assertEqual(list_loans_to_return(db=db, _admin=None), [])
            with self.assertRaises(HTTPException) as ctx:
                confirm_loan_receipt(self.loan_id, db=db, _admin=None)
            self.assertEqual(ctx.exception.status_code, 409)

    def test_cannot_cancel_another_users_loan(self):
        """Un utente non può annullare il prestito di un altro utente: risposta 404."""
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
        """Annullare una prenotazione la elimina e libera il posto."""
        with self.sessions() as db:
            cancel_booking(self.booking_id, db=db, current_user=db.get(User, self.owner_id))
        with self.sessions() as db:
            self.assertIsNone(db.get(EventBooking, self.booking_id))
            self.assertEqual(db.get(Event, self.event_id).available_seats, 10)

    def test_cannot_cancel_another_users_booking(self):
        """Un utente non può annullare la prenotazione di un altro utente: risposta 404."""
        with self.sessions() as db:
            with self.assertRaises(HTTPException) as ctx:
                cancel_booking(self.booking_id, db=db, current_user=db.get(User, self.other_id))
            self.assertEqual(ctx.exception.status_code, 404)
        with self.sessions() as db:
            self.assertIsNotNone(db.get(EventBooking, self.booking_id))
            self.assertEqual(db.get(Event, self.event_id).available_seats, 9)

    def test_admin_can_cancel_any_loan_and_booking(self):
        """Un admin può annullare prestiti e prenotazioni di qualsiasi utente."""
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
