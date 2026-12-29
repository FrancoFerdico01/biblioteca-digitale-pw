import unittest
from datetime import date

from fastapi import HTTPException
from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker

from app.database import Base
from app.models import Book, Loan, Review, User
from app.routers.users import delete_user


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
        with self.sessions() as db:
            delete_user(self.free_id, db=db, _admin=None)
        with self.sessions() as db:
            self.assertIsNone(db.get(User, self.free_id))

    def test_cannot_delete_user_with_active_loan(self):
        with self.sessions() as db:
            with self.assertRaises(HTTPException) as ctx:
                delete_user(self.borrower_id, db=db, _admin=None)
            self.assertEqual(ctx.exception.status_code, 409)
        with self.sessions() as db:
            self.assertIsNotNone(db.get(User, self.borrower_id))
            self.assertIsNotNone(db.scalar(select(Loan.id)))

    def test_cannot_delete_user_with_review(self):
        with self.sessions() as db:
            db.add(Review(
                user_id=self.free_id, kind="site", rating=5,
                comment="Ottimo", status="approved",
            ))
            db.commit()
        with self.sessions() as db:
            with self.assertRaises(HTTPException) as ctx:
                delete_user(self.free_id, db=db, _admin=None)
            self.assertEqual(ctx.exception.status_code, 409)
            self.assertIn("recensioni", ctx.exception.detail)
        with self.sessions() as db:
            self.assertIsNotNone(db.get(User, self.free_id))
            self.assertIsNotNone(db.scalar(select(Review.id)))

    def test_cannot_delete_admin_account(self):
        with self.sessions() as db:
            with self.assertRaises(HTTPException) as ctx:
                delete_user(self.admin_id, db=db, _admin=None)
            self.assertEqual(ctx.exception.status_code, 404)
        with self.sessions() as db:
            self.assertIsNotNone(db.get(User, self.admin_id))


if __name__ == "__main__":
    unittest.main()
