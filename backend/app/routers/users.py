from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import and_, delete, or_, select
from sqlalchemy.orm import Session

from ..database import get_db, lock_row, serialized_write
from ..dependencies import get_current_admin, get_current_user, lock_current_user
from ..models import Event, EventBooking, Loan, Review, User
from ..schemas import UserOut

router = APIRouter(prefix="/users", tags=["users"])


def _has_unresolved_loan(db: Session, user_id: int) -> bool:
    """True se l'utente ha un libro non restituito o annullato non ancora confermato dall'admin."""
    loan_id = db.scalar(
        select(Loan.id)
        .where(
            Loan.user_id == user_id,
            or_(
                Loan.returned_at.is_(None),
                and_(Loan.cancelled_at.is_not(None), Loan.received_at.is_(None)),
            ),
        )
        .limit(1)
    )
    return loan_id is not None


def _remove_user_account(db: Session, user: User) -> None:
    """Rimuove l'utente e i suoi dati: annulla le prenotazioni restituendo i posti, poi storico e recensioni."""
    # Le prenotazioni agli eventi vengono annullate, restituendo i posti come in cancel_booking
    bookings = db.scalars(select(EventBooking).where(EventBooking.user_id == user.id)).all()
    for booking in bookings:
        event = lock_row(db, Event, booking.event_id)
        if event is not None:
            event.available_seats += booking.seats
        db.delete(booking)

    # Storico prestiti restituiti e recensioni sono dati personali dell'utente
    db.execute(delete(Loan).where(Loan.user_id == user.id))
    db.execute(delete(Review).where(Review.user_id == user.id))
    db.delete(user)


# Consultazione degli utenti
@router.get("", response_model=list[UserOut])
def list_users(
    db: Session = Depends(get_db),
    _admin=Depends(get_current_admin),
):
    """Elenco degli utenti registrati, escluso l'admin (solo admin)."""
    return db.scalars(
        select(User).where(User.is_admin.is_(False)).order_by(User.id)
    ).all()


# Eliminazione dell'account da parte dell'utente
# Dichiarata prima di "/{user_id}" così "me" non viene letto come id.
@router.delete("/me", status_code=status.HTTP_204_NO_CONTENT)
def delete_my_account(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Elimina l'account dell'utente loggato. Bloccato se ha un libro in prestito non restituito."""
    with serialized_write(db):
        user = lock_current_user(db, current_user.id)
        if user.is_admin:
            raise HTTPException(
                status.HTTP_403_FORBIDDEN, "L'account amministratore non può essere eliminato"
            )

        if _has_unresolved_loan(db, user.id):
            raise HTTPException(
                status.HTTP_409_CONFLICT,
                "Non puoi eliminare l'account finché hai un libro in prestito o in attesa "
                "della conferma di ricezione da parte dell'admin: restituisci tutti i libri prima",
            )

        _remove_user_account(db, user)
        db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


# Eliminazione di un utente
@router.delete("/{user_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_user(
    user_id: int,
    db: Session = Depends(get_db),
    _admin=Depends(get_current_admin),
):
    """Elimina un utente se non ha libri in prestito o in attesa di conferma di ricezione."""
    with serialized_write(db):
        # Il blocco coordina i controlli con la creazione di dati legati all'utente.
        user = lock_row(db, User, user_id)
        if user is None or user.is_admin:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Utente non trovato")

        if _has_unresolved_loan(db, user_id):
            raise HTTPException(
                status.HTTP_409_CONFLICT,
                "Impossibile eliminare: l'utente ha ancora libri in prestito o in attesa "
                "della conferma di ricezione",
            )

        _remove_user_account(db, user)
        db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
