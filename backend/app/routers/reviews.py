from datetime import date, datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..database import get_db, serialized_write
from ..dependencies import get_current_admin, get_current_user, lock_current_user
from ..models import Book, Event, EventBooking, Loan, Review, User
from ..schemas import ReviewCreate, ReviewOut, ReviewUpdate

router = APIRouter(prefix="/reviews", tags=["reviews"])


# Dati restituiti e requisiti per scrivere una recensione
def _to_out(db: Session, review: Review) -> ReviewOut:
    """Converte una recensione aggiungendo titolo del libro/evento e nome dell'autore."""
    target_title = None
    if review.kind == "book":
        book = db.get(Book, review.target_id)
        target_title = book.title if book else None
    elif review.kind == "event":
        event = db.get(Event, review.target_id)
        target_title = event.title if event else None

    return ReviewOut(
        id=review.id,
        kind=review.kind,
        target_id=review.target_id,
        target_title=target_title,
        author_name=(
            f"{review.user.first_name} {review.user.last_name}"
            if review.user
            else "Autore non disponibile"
        ),
        rating=review.rating,
        comment=review.comment,
        status=review.status,
        created_at=review.created_at,
        updated_at=review.updated_at,
    )


def _check_eligibility(
    db: Session, user: User, kind: str, target_id: int | None
) -> None:
    """Verifica il prestito per i libri e la partecipazione agli eventi passati."""
    if kind == "site":
        if target_id is not None:
            raise HTTPException(
                status.HTTP_400_BAD_REQUEST,
                "Il feedback generale non richiede un bersaglio",
            )
        return

    if target_id is None:
        raise HTTPException(
            status.HTTP_400_BAD_REQUEST, "Indica il libro o l'evento da recensire"
        )

    if kind == "book":
        if db.get(Book, target_id) is None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Libro non trovato")
        has_loan = db.scalar(
            select(Loan.id)
            .where(Loan.user_id == user.id, Loan.book_id == target_id)
            .limit(1)
        )
        if has_loan is None:
            raise HTTPException(
                status.HTTP_403_FORBIDDEN,
                "Puoi recensire solo i libri che hai preso in prestito",
            )
        return

    event = db.get(Event, target_id)
    if event is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Evento non trovato")
    if event.event_date >= date.today():
        raise HTTPException(
            status.HTTP_403_FORBIDDEN,
            "Potrai recensire l'evento dopo la sua data",
        )
    has_booking = db.scalar(
        select(EventBooking.id)
        .where(EventBooking.user_id == user.id, EventBooking.event_id == target_id)
        .limit(1)
    )
    if has_booking is None:
        raise HTTPException(
            status.HTTP_403_FORBIDDEN,
            "Puoi recensire solo gli eventi a cui hai partecipato",
        )


# Consultazione delle recensioni
@router.get("/public", response_model=list[ReviewOut])
def list_public_reviews(db: Session = Depends(get_db)):
    """Recensioni approvate (libri, eventi e feedback generali), pubbliche, dalla più recente."""
    stmt = (
        select(Review)
        .where(Review.status == "approved")
        .order_by(Review.created_at.desc())
    )
    return [_to_out(db, review) for review in db.scalars(stmt).all()]


@router.get("/me", response_model=list[ReviewOut])
def my_reviews(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Recensioni dell'utente loggato, in qualsiasi stato di approvazione."""
    stmt = (
        select(Review)
        .where(Review.user_id == current_user.id)
        .order_by(Review.created_at.desc())
    )
    return [_to_out(db, review) for review in db.scalars(stmt).all()]


@router.get("/pending", response_model=list[ReviewOut])
def pending_reviews(
    db: Session = Depends(get_db),
    _admin=Depends(get_current_admin),
):
    """Recensioni in attesa di approvazione, dalla più vecchia."""
    stmt = (
        select(Review)
        .where(Review.status == "pending")
        .order_by(Review.created_at)
    )
    return [_to_out(db, review) for review in db.scalars(stmt).all()]


@router.get("/approved", response_model=list[ReviewOut])
def approved_reviews(
    db: Session = Depends(get_db),
    _admin=Depends(get_current_admin),
):
    """Recensioni approvate e pubblicate, dalla più recente."""
    stmt = (
        select(Review)
        .where(Review.status == "approved")
        .order_by(Review.created_at.desc())
    )
    return [_to_out(db, review) for review in db.scalars(stmt).all()]


# Creazione e modifica
@router.post("", response_model=ReviewOut, status_code=status.HTTP_201_CREATED)
def create_review(
    payload: ReviewCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Crea una recensione o un feedback. Resta in attesa finché l'admin non la approva."""
    with serialized_write(db):
        user = lock_current_user(db, current_user.id)
        _check_eligibility(db, user, payload.kind, payload.target_id)

        # Il blocco sull'utente protegge anche i feedback con target NULL.
        existing = db.scalar(
            select(Review.id).where(
                Review.user_id == user.id,
                Review.kind == payload.kind,
                Review.target_id.is_(None)
                if payload.target_id is None
                else Review.target_id == payload.target_id,
            )
        )
        if existing is not None:
            raise HTTPException(
                status.HTTP_409_CONFLICT,
                "Hai già inviato una recensione per questo elemento",
            )

        review = Review(
            user_id=user.id,
            kind=payload.kind,
            target_id=payload.target_id,
            rating=payload.rating,
            comment=payload.comment.strip(),
            status="pending",
        )
        db.add(review)
        db.commit()
    db.refresh(review)
    return _to_out(db, review)


@router.put("/{review_id}", response_model=ReviewOut)
def update_review(
    review_id: int,
    payload: ReviewUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Modifica la propria recensione: torna in attesa di approvazione."""
    review = db.get(Review, review_id)
    if review is None or review.user_id != current_user.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Recensione non trovata")

    review.rating = payload.rating
    review.comment = payload.comment.strip()
    review.status = "pending"
    review.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(review)
    return _to_out(db, review)


# Approvazione ed eliminazione
@router.post("/{review_id}/approve", response_model=ReviewOut)
def approve_review(
    review_id: int,
    db: Session = Depends(get_db),
    _admin=Depends(get_current_admin),
):
    """Approva una recensione, che diventa visibile al pubblico."""
    review = db.get(Review, review_id)
    if review is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Recensione non trovata")
    review.status = "approved"
    db.commit()
    db.refresh(review)
    return _to_out(db, review)


@router.delete("/{review_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_review(
    review_id: int,
    db: Session = Depends(get_db),
    _admin=Depends(get_current_admin),
):
    """Rifiuta o rimuove una recensione."""
    review = db.get(Review, review_id)
    if review is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Recensione non trovata")
    db.delete(review)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
