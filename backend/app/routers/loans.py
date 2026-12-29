from datetime import date, datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..database import get_db, lock_row, serialized_write
from ..dependencies import get_current_admin, get_current_user, lock_current_user
from ..models import Book, Loan, User
from ..schemas import LoanAdminOut, LoanCreate, LoanOut

router = APIRouter(prefix="/loans", tags=["loans"])

LOAN_DAYS = 31
MAX_ACTIVE_LOANS = 1


# Creazione di un prestito
@router.post("", response_model=LoanOut, status_code=status.HTTP_201_CREATED)
def create_loan(
    data: LoanCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Prenota e ritira il libro in un solo passaggio: il prestito parte oggi."""
    with serialized_write(db):
        user = lock_current_user(db, current_user.id)
        book = lock_row(db, Book, data.book_id)
        if book is None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Libro non trovato")

        active_for_user = db.scalar(
            select(Loan).where(Loan.user_id == user.id, Loan.returned_at.is_(None))
        )
        if active_for_user is not None:
            raise HTTPException(
                status.HTTP_409_CONFLICT,
                f"Hai già {MAX_ACTIVE_LOANS} prestito attivo: restituiscilo prima di prenderne un altro",
            )

        if book.available_copies <= 0:
            raise HTTPException(status.HTTP_409_CONFLICT, "Nessuna copia disponibile")

        start = date.today()
        loan = Loan(
            user_id=user.id,
            book_id=book.id,
            start_date=start,
            due_date=start + timedelta(days=LOAN_DAYS),
        )
        book.available_copies -= 1
        db.add(loan)
        db.commit()
    db.refresh(loan)
    return loan


# Consultazione dei prestiti
@router.get("", response_model=list[LoanAdminOut])
def list_active_loans(
    db: Session = Depends(get_db),
    _admin=Depends(get_current_admin),
):
    """Prestiti ancora in corso (non restituiti), dalla scadenza più vicina."""
    return db.scalars(
        select(Loan).where(Loan.returned_at.is_(None)).order_by(Loan.due_date)
    ).all()


@router.get("/me", response_model=list[LoanOut])
def my_loans(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Prestiti dell'utente loggato, dal più recente."""
    return db.scalars(
        select(Loan).where(Loan.user_id == current_user.id).order_by(Loan.id.desc())
    ).all()


# Restituzione e annullamento
@router.post("/{loan_id}/return", response_model=LoanOut)
def return_loan(
    loan_id: int,
    db: Session = Depends(get_db),
    _admin=Depends(get_current_admin),
):
    """Registra la restituzione del libro, operazione riservata all'admin."""
    with serialized_write(db):
        loan = lock_row(db, Loan, loan_id)
        if loan is None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Prestito non trovato")
        if loan.returned_at is not None:
            raise HTTPException(status.HTTP_409_CONFLICT, "Prestito già restituito")
        book = lock_row(db, Book, loan.book_id)
        if book is None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Libro non trovato")
        loan.returned_at = datetime.now(timezone.utc)
        book.available_copies += 1
        db.commit()
    db.refresh(loan)
    return loan


@router.delete("/{loan_id}", status_code=status.HTTP_204_NO_CONTENT)
def cancel_loan(
    loan_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """L'utente annulla i propri prestiti, l'admin può annullarli tutti."""
    with serialized_write(db):
        loan = lock_row(db, Loan, loan_id)
        if loan is None or (
            loan.user_id != current_user.id and not current_user.is_admin
        ):
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Prestito non trovato")
        if loan.returned_at is not None:
            raise HTTPException(
                status.HTTP_409_CONFLICT,
                "Prestito già restituito, non può essere annullato",
            )
        book = lock_row(db, Book, loan.book_id)
        if book is None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Libro non trovato")
        book.available_copies += 1
        db.delete(loan)
        db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
