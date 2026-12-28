from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..database import get_db
from ..dependencies import get_current_admin
from ..models import EventBooking, Loan, Review, User
from ..schemas import UserOut

router = APIRouter(prefix="/users", tags=["users"])


@router.get("", response_model=list[UserOut])
def list_users(
    db: Session = Depends(get_db),
    _admin=Depends(get_current_admin),
):
    """Elenco degli utenti registrati, escluso l'admin (solo admin)."""
    return db.scalars(
        select(User).where(User.is_admin.is_(False)).order_by(User.id)
    ).all()


@router.delete("/{user_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_user(
    user_id: int,
    db: Session = Depends(get_db),
    _admin=Depends(get_current_admin),
):
    """Elimina un utente solo se non ha prestiti, prenotazioni o recensioni collegate."""
    user = db.get(User, user_id)
    if user is None or user.is_admin:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Utente non trovato")

    has_loans = db.scalar(select(Loan.id).where(Loan.user_id == user_id).limit(1)) is not None
    has_bookings = db.scalar(select(EventBooking.id).where(EventBooking.user_id == user_id).limit(1)) is not None
    if has_loans or has_bookings:
        raise HTTPException(
            status.HTTP_409_CONFLICT,
            "Impossibile eliminare: l'utente ha prestiti o prenotazioni collegate",
        )

    has_reviews = db.scalar(select(Review.id).where(Review.user_id == user_id).limit(1)) is not None
    if has_reviews:
        raise HTTPException(
            status.HTTP_409_CONFLICT,
            "Impossibile eliminare: l'utente ha recensioni collegate",
        )

    db.delete(user)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
