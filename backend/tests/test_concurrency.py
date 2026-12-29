import asyncio
import tempfile
import threading
import unittest
from concurrent.futures import ThreadPoolExecutor
from datetime import date, timedelta
from pathlib import Path

from fastapi import FastAPI, HTTPException
from sqlalchemy import create_engine, func, select
from sqlalchemy.engine import URL
from sqlalchemy.orm import sessionmaker

from app.database import Base, get_db
from app.models import Book, Event, EventBooking, Loan, Review, User
from app.routers import events
from app.routers.books import delete_book
from app.routers.events import book_event, cancel_booking, delete_event
from app.routers.loans import cancel_loan, create_loan, return_loan
from app.routers.reviews import create_review
from app.routers.users import delete_user
from app.schemas import LoanCreate, ReviewCreate
from app.security import create_access_token


def _allowed_outcomes(create_codes, delete_codes):
    """Combinazioni di esiti ordinate possibili per una coppia creazione/cancellazione."""
    return {tuple(sorted((c, d))) for c in create_codes for d in delete_codes}


class ConcurrentRequestsTest(unittest.TestCase):
    """Operazioni simultanee su risorse e utenti condivisi."""

    def setUp(self):
        # Un database su file permette alle sessioni dei thread di condividere i dati.
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        url = URL.create("sqlite", database=str(Path(directory.name) / "test.db"))
        self.engine = create_engine(
            url, connect_args={"check_same_thread": False, "timeout": 10}
        )
        self.addCleanup(self.engine.dispose)
        Base.metadata.create_all(self.engine)
        self.sessions = sessionmaker(bind=self.engine, autoflush=False)

        with self.sessions() as db:
            users = [
                User(
                    first_name="Nome", last_name="Cognome",
                    email=f"user{i}@example.com", hashed_password="hash",
                )
                for i in range(8)
            ]
            books = [
                Book(title=f"Libro {i}", author="Autore", total_copies=1, available_copies=1)
                for i in range(2)
            ]
            event = Event(
                title="Evento",
                event_date=date.today() + timedelta(days=1),
                event_time="10:00",
                location="Sala",
                total_seats=1,
                available_seats=1,
            )
            db.add_all([*users, *books, event])
            db.commit()
            self.user_ids = [user.id for user in users]
            self.book_ids = [book.id for book in books]
            self.event_id = event.id

    def _run_parallel(self, operations):
        # Tutti i thread attendono qui prima di eseguire le operazioni.
        barrier = threading.Barrier(len(operations))

        def run(operation):
            user_id, action = operation
            with self.sessions() as db:
                user = db.get(User, user_id)
                barrier.wait(timeout=10)
                try:
                    return action(db, user)
                except HTTPException as error:
                    return error.status_code

        with ThreadPoolExecutor(max_workers=len(operations)) as executor:
            return list(executor.map(run, operations))

    def test_only_one_user_can_reserve_the_last_seat(self):
        """Con un solo posto disponibile, una sola prenotazione concorrente riesce."""
        def reserve(db, user):
            book_event(self.event_id, db=db, current_user=user)
            return 201

        results = self._run_parallel([(user_id, reserve) for user_id in self.user_ids])
        self.assertCountEqual(results, [201] + [409] * 7)
        with self.sessions() as db:
            self.assertEqual(db.get(Event, self.event_id).available_seats, 0)
            self.assertEqual(db.scalar(select(func.count(EventBooking.id))), 1)

    def test_same_user_cannot_reserve_twice(self):
        """Lo stesso utente, con richieste simultanee, non può prenotare due volte lo stesso evento."""
        with self.sessions() as db:
            event = db.get(Event, self.event_id)
            event.total_seats = event.available_seats = 8
            db.commit()

        def reserve(db, user):
            book_event(self.event_id, db=db, current_user=user)
            return 201

        results = self._run_parallel([(self.user_ids[0], reserve)] * 8)
        self.assertCountEqual(results, [201] + [409] * 7)
        with self.sessions() as db:
            self.assertEqual(db.get(Event, self.event_id).available_seats, 7)
            self.assertEqual(db.scalar(select(func.count(EventBooking.id))), 1)

    def test_concurrent_booking_requests_include_auth_and_event_cleanup(self):
        """Le prenotazioni simultanee passano davvero dall'autenticazione HTTP e rispettano i posti."""
        # La richiesta passa anche dalle dipendenze FastAPI e dall'autenticazione.
        app = FastAPI()
        app.include_router(events.router)

        def test_db():
            with self.sessions() as db:
                yield db

        app.dependency_overrides[get_db] = test_db

        async def request(user_id):
            token = create_access_token(user_id)
            path = f"/events/{self.event_id}/bookings"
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
                "headers": [(b"authorization", f"Bearer {token}".encode())],
                "client": ("127.0.0.1", 12345),
                "server": ("test", 80),
            }
            messages = []

            async def receive():
                return {"type": "http.request", "body": b"", "more_body": False}

            async def send(message):
                messages.append(message)

            await app(scope, receive, send)
            return next(
                message["status"]
                for message in messages
                if message["type"] == "http.response.start"
            )

        async def requests():
            return await asyncio.gather(*(request(user_id) for user_id in self.user_ids))

        self.assertCountEqual(asyncio.run(requests()), [201] + [409] * 7)
        with self.sessions() as db:
            self.assertEqual(db.get(Event, self.event_id).available_seats, 0)
            self.assertEqual(db.scalar(select(func.count(EventBooking.id))), 1)

    def test_only_one_user_can_borrow_the_last_copy(self):
        """Con una sola copia disponibile, un solo prestito concorrente riesce."""
        def borrow(db, user):
            create_loan(LoanCreate(book_id=self.book_ids[0]), db=db, current_user=user)
            return 201

        results = self._run_parallel([(user_id, borrow) for user_id in self.user_ids])
        self.assertCountEqual(results, [201] + [409] * 7)
        with self.sessions() as db:
            self.assertEqual(db.get(Book, self.book_ids[0]).available_copies, 0)
            self.assertEqual(db.scalar(select(func.count(Loan.id))), 1)

    def test_same_user_cannot_borrow_two_different_books(self):
        """Lo stesso utente, con richieste simultanee, non ottiene due prestiti diversi."""
        def borrow(book_id):
            def action(db, user):
                create_loan(LoanCreate(book_id=book_id), db=db, current_user=user)
                return 201

            return action

        results = self._run_parallel([
            (self.user_ids[0], borrow(self.book_ids[index % 2]))
            for index in range(8)
        ])
        self.assertCountEqual(results, [201] + [409] * 7)
        with self.sessions() as db:
            self.assertEqual(db.scalar(select(func.count(Loan.id))), 1)
            available = sum(db.get(Book, book_id).available_copies for book_id in self.book_ids)
            self.assertEqual(available, 1)

    def test_duplicate_site_feedback_is_rejected(self):
        """Più recensioni del sito simultanee dallo stesso utente: ne resta solo una."""
        def review(db, user):
            create_review(
                ReviewCreate(kind="site", rating=5, comment="Bello"),
                db=db, current_user=user,
            )
            return 201

        results = self._run_parallel([(self.user_ids[0], review)] * 8)
        self.assertCountEqual(results, [201] + [409] * 7)
        with self.sessions() as db:
            self.assertEqual(db.scalar(select(func.count(Review.id))), 1)

    def test_duplicate_book_review_is_rejected(self):
        """Più recensioni simultanee dello stesso libro dallo stesso utente: ne resta solo una."""
        with self.sessions() as db:
            create_loan(
                LoanCreate(book_id=self.book_ids[0]),
                db=db, current_user=db.get(User, self.user_ids[0]),
            )

        def review(db, user):
            create_review(
                ReviewCreate(kind="book", target_id=self.book_ids[0], rating=5, comment="Bello"),
                db=db, current_user=user,
            )
            return 201

        results = self._run_parallel([(self.user_ids[0], review)] * 8)
        self.assertCountEqual(results, [201] + [409] * 7)
        with self.sessions() as db:
            self.assertEqual(db.scalar(select(func.count(Review.id))), 1)

    def test_booking_cancellation_restores_the_seat_once(self):
        """Annullamenti simultanei della stessa prenotazione restituiscono il posto una sola volta."""
        with self.sessions() as db:
            book_event(self.event_id, db=db, current_user=db.get(User, self.user_ids[0]))
            booking_id = db.scalar(select(EventBooking.id))

        def cancel(db, user):
            return cancel_booking(booking_id, db=db, current_user=user).status_code

        results = self._run_parallel([(self.user_ids[0], cancel)] * 8)
        self.assertCountEqual(results, [204] + [404] * 7)
        with self.sessions() as db:
            self.assertEqual(db.get(Event, self.event_id).available_seats, 1)
            self.assertEqual(db.scalar(select(func.count(EventBooking.id))), 0)

    def test_loan_return_and_cancellation_restore_the_copy_once(self):
        """Restituzione e annullamento simultanei dello stesso prestito restituiscono la copia una sola volta."""
        with self.sessions() as db:
            loan = create_loan(
                LoanCreate(book_id=self.book_ids[0]),
                db=db, current_user=db.get(User, self.user_ids[0]),
            )
            loan_id = loan.id

        def cancel(db, user):
            return cancel_loan(loan_id, db=db, current_user=user).status_code

        def return_book(db, user):
            return_loan(loan_id, db=db, _admin=user)
            return 200

        results = self._run_parallel([
            (self.user_ids[0], cancel), (self.user_ids[1], return_book)
        ])
        # Entrambi gli ordini sono possibili. Se vince l'annullamento dell'utente la copia
        # resta in attesa della conferma di ricezione dell'admin; altrimenti va ripristinata una sola volta.
        self.assertIn(tuple(sorted(results)), _allowed_outcomes([200, 204, 404, 409], [200, 204, 404, 409]))
        with self.sessions() as db:
            loan = db.get(Loan, loan_id)
            expected_copies = 0 if loan.cancelled_at is not None else 1
            self.assertEqual(db.get(Book, self.book_ids[0]).available_copies, expected_copies)
            self.assertTrue(loan.returned_at is not None)

    def test_booking_and_event_deletion_do_not_leave_orphans(self):
        """Prenotazione e cancellazione dell'evento in parallelo non lasciano prenotazioni orfane."""
        def reserve(db, user):
            book_event(self.event_id, db=db, current_user=user)
            return 201

        def delete(db, user):
            return delete_event(self.event_id, db=db, _admin=user).status_code

        results = self._run_parallel([
            (self.user_ids[0], reserve), (self.user_ids[1], delete)
        ])
        self.assertIn(tuple(sorted(results)), _allowed_outcomes([201, 401, 404, 409], [204, 401, 404, 409]))
        with self.sessions() as db:
            event = db.get(Event, self.event_id)
            bookings = db.scalar(select(func.count(EventBooking.id)))
            self.assertEqual(bookings, 1 if event is not None else 0)

    def test_loan_and_book_deletion_do_not_leave_orphans(self):
        """Prestito e cancellazione del libro in parallelo non lasciano prestiti orfani."""
        def borrow(db, user):
            create_loan(LoanCreate(book_id=self.book_ids[0]), db=db, current_user=user)
            return 201

        def delete(db, user):
            return delete_book(self.book_ids[0], db=db, _admin=user).status_code

        results = self._run_parallel([
            (self.user_ids[0], borrow), (self.user_ids[1], delete)
        ])
        self.assertIn(tuple(sorted(results)), _allowed_outcomes([201, 401, 404, 409], [204, 401, 404, 409]))
        with self.sessions() as db:
            book = db.get(Book, self.book_ids[0])
            loans = db.scalar(select(func.count(Loan.id)))
            self.assertEqual(loans, 1 if book is not None else 0)

    def test_feedback_and_user_deletion_do_not_leave_orphans(self):
        """Recensione e cancellazione dell'utente in parallelo non lasciano recensioni orfane."""
        def review(db, user):
            create_review(
                ReviewCreate(kind="site", rating=5, comment="Bello"),
                db=db, current_user=user,
            )
            return 201

        def delete(db, user):
            return delete_user(self.user_ids[0], db=db, _admin=user).status_code

        results = self._run_parallel([
            (self.user_ids[0], review), (self.user_ids[1], delete)
        ])
        self.assertIn(tuple(sorted(results)), _allowed_outcomes([201, 401, 404, 409], [204, 401, 404, 409]))
        with self.sessions() as db:
            user = db.get(User, self.user_ids[0])
            reviews = db.scalar(select(func.count(Review.id)))
            self.assertEqual(reviews, 1 if user is not None else 0)

    def test_booking_and_user_deletion_do_not_leave_orphans(self):
        """Prenotazione e cancellazione dell'utente in parallelo non lasciano prenotazioni orfane."""
        def reserve(db, user):
            book_event(self.event_id, db=db, current_user=user)
            return 201

        def delete(db, user):
            return delete_user(self.user_ids[0], db=db, _admin=user).status_code

        results = self._run_parallel([
            (self.user_ids[0], reserve), (self.user_ids[1], delete)
        ])
        self.assertIn(tuple(sorted(results)), _allowed_outcomes([201, 401, 404, 409], [204, 401, 404, 409]))
        with self.sessions() as db:
            user = db.get(User, self.user_ids[0])
            bookings = db.scalar(select(func.count(EventBooking.id)))
            self.assertEqual(bookings, 1 if user is not None else 0)

    def test_loan_and_user_deletion_do_not_leave_orphans(self):
        """Prestito e cancellazione dell'utente in parallelo non lasciano prestiti orfani."""
        def borrow(db, user):
            create_loan(LoanCreate(book_id=self.book_ids[0]), db=db, current_user=user)
            return 201

        def delete(db, user):
            return delete_user(self.user_ids[0], db=db, _admin=user).status_code

        results = self._run_parallel([
            (self.user_ids[0], borrow), (self.user_ids[1], delete)
        ])
        self.assertIn(tuple(sorted(results)), _allowed_outcomes([201, 401, 404, 409], [204, 401, 404, 409]))
        with self.sessions() as db:
            user = db.get(User, self.user_ids[0])
            loans = db.scalar(select(func.count(Loan.id)))
            self.assertEqual(loans, 1 if user is not None else 0)
