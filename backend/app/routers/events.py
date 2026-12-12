from datetime import date

from fastapi import APIRouter, Depends, File, Form, HTTPException, Response, UploadFile, status
from sqlalchemy import delete, func, select
from sqlalchemy.orm import Session

from ..database import get_db
from ..dependencies import get_current_admin, get_current_user
from ..models import Event, EventBooking, User
from ..schemas import EventBookingOut, EventOut
from ..uploads import delete_image, save_image


def purge_expired_events(db: Session = Depends(get_db)) -> None:
    """Elimina gli eventi passati senza prenotazioni, con le loro immagini.
    Quelli con prenotazioni restano, così chi ha partecipato può lasciare una recensione."""
    has_bookings = select(EventBooking.id).where(EventBooking.event_id == Event.id).exists()
    expired = db.scalars(select(Event).where(Event.event_date < date.today(), ~has_bookings)).all()
    if not expired:
        return

    expired_ids = [event.id for event in expired]
    images = [event.image_url for event in expired]
    db.execute(delete(Event).where(Event.id.in_(expired_ids)))
    db.commit()
    for image_url in images:
        delete_image(image_url)


router = APIRouter(
    prefix="/events",
    tags=["events"],
    dependencies=[Depends(purge_expired_events)],
)


@router.get("", response_model=list[EventOut])
def list_events(db: Session = Depends(get_db)):
    """Eventi pubblici futuri (oggi incluso), dal più vicino nel tempo."""
    stmt = (
        select(Event)
        .where(Event.event_date >= date.today())
        .order_by(Event.event_date, Event.event_time)
    )
    return db.scalars(stmt).all()


@router.post("", response_model=EventOut, status_code=status.HTTP_201_CREATED)
def create_event(
    title: str = Form(..., min_length=1, max_length=200),
    event_date: date = Form(...),
    event_time: str = Form(..., max_length=10),
    location: str = Form(..., min_length=1, max_length=200),
    total_seats: int = Form(..., ge=1, le=10000),
    description: str | None = Form(None),
    image: UploadFile | None = File(None),
    db: Session = Depends(get_db),
    _admin=Depends(get_current_admin),
):
    """Crea un evento. I posti disponibili partono uguali al totale."""
    if event_date < date.today():
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Non puoi creare un evento con una data passata")

    event = Event(
        title=title,
        description=description or None,
        event_date=event_date,
        event_time=event_time,
        location=location,
        image_url=save_image(image),
        total_seats=total_seats,
        available_seats=total_seats,
    )
    db.add(event)
    db.commit()
    db.refresh(event)
    return event


@router.delete("/{event_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_event(
    event_id: int,
    db: Session = Depends(get_db),
    _admin=Depends(get_current_admin),
):
    """Elimina un evento. Non è possibile se ci sono prenotazioni, per non lasciarle orfane."""
    event = db.get(Event, event_id)
    if event is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Evento non trovato")

    has_bookings = db.scalar(select(EventBooking.id).where(EventBooking.event_id == event_id).limit(1)) is not None
    if has_bookings:
        raise HTTPException(status.HTTP_409_CONFLICT, "Impossibile eliminare: l'evento ha prenotazioni collegate")

    image_url = event.image_url
    db.delete(event)
    db.commit()
    delete_image(image_url)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/bookings", response_model=list[EventBookingOut])
def list_active_bookings(
    db: Session = Depends(get_db),
    _admin=Depends(get_current_admin),
):
    """Tutte le prenotazioni agli eventi, dalla più recente."""
    stmt = select(EventBooking).order_by(EventBooking.created_at.desc())
    return db.scalars(stmt).all()


@router.get("/bookings/me", response_model=list[EventBookingOut])
def my_bookings(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Prenotazioni agli eventi dell'utente loggato, dalla più recente."""
    stmt = (
        select(EventBooking)
        .where(EventBooking.user_id == current_user.id)
        .order_by(EventBooking.created_at.desc())
    )
    return db.scalars(stmt).all()


@router.delete("/bookings/{booking_id}", status_code=status.HTTP_204_NO_CONTENT)
def cancel_booking(
    booking_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Annulla una prenotazione: l'utente può annullare le proprie, l'admin quelle di chiunque."""
    booking = db.get(EventBooking, booking_id)
    if booking is None or (booking.user_id != current_user.id and not current_user.is_admin):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Prenotazione non trovata")
    if booking.event.event_date < date.today():
        raise HTTPException(status.HTTP_409_CONFLICT, "Non puoi annullare la prenotazione di un evento già svolto")
    booking.event.available_seats += booking.seats
    db.delete(booking)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/bookings/count")
def count_bookings(
    db: Session = Depends(get_db),
    _admin=Depends(get_current_admin),
):
    """Numero totale di prenotazioni agli eventi, per la dashboard."""
    total = db.scalar(select(func.count(EventBooking.id))) or 0
    return {"total": total}


@router.post("/{event_id}/bookings", status_code=status.HTTP_201_CREATED)
def book_event(
    event_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Prenota un posto per l'utente loggato: un solo posto a persona per evento."""
    event = db.get(Event, event_id)
    if event is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Evento non trovato")
    if event.event_date < date.today():
        raise HTTPException(status.HTTP_409_CONFLICT, "Non puoi prenotare un evento già svolto")

    already_booked = db.scalar(
        select(EventBooking).where(
            EventBooking.user_id == current_user.id,
            EventBooking.event_id == event_id,
        )
    )
    if already_booked is not None:
        raise HTTPException(status.HTTP_409_CONFLICT, "Hai già prenotato un posto per questo evento")

    if event.available_seats <= 0:
        raise HTTPException(status.HTTP_409_CONFLICT, "Nessun posto disponibile")

    event.available_seats -= 1
    db.add(EventBooking(user_id=current_user.id, event_id=event_id, seats=1))
    db.commit()
    return {"event_id": event_id, "seats": 1}
