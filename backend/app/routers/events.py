from datetime import date

from fastapi import (
    APIRouter,
    Depends,
    File,
    Form,
    HTTPException,
    Response,
    UploadFile,
    status,
)
from sqlalchemy import delete, func, select
from sqlalchemy.orm import Session

from ..database import get_db, lock_row, serialized_write
from ..dependencies import get_current_admin, get_current_user, lock_current_user
from ..models import Event, EventBooking, User
from ..schemas import Description, EventBookingOut, EventOut
from ..uploads import delete_image, delete_image_record, save_image


# Pulizia degli eventi passati
def purge_expired_events(db: Session = Depends(get_db)) -> None:
    """Conserva gli eventi con prenotazioni, necessari per le recensioni."""
    has_bookings = (
        select(EventBooking.id).where(EventBooking.event_id == Event.id).exists()
    )
    expired = db.scalars(
        select(Event).where(Event.event_date < date.today(), ~has_bookings)
    ).all()
    if not expired:
        return

    expired_ids = [event.id for event in expired]
    images = [event.image_url for event in expired]
    for image_url in images:
        delete_image_record(image_url, db)
    db.execute(delete(Event).where(Event.id.in_(expired_ids)))
    db.commit()
    for image_url in images:
        delete_image(image_url)


# La pulizia viene eseguita prima delle richieste alle API degli eventi.
router = APIRouter(
    prefix="/events",
    tags=["events"],
    dependencies=[Depends(purge_expired_events)],
)


# Consultazione e gestione degli eventi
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
    total_seats: int = Form(..., ge=1, le=100),
    description: Description | None = Form(None, max_length=2000),
    image: UploadFile | None = File(None),
    db: Session = Depends(get_db),
    _admin=Depends(get_current_admin),
):
    """Crea un evento. I posti disponibili partono uguali al totale."""
    if event_date < date.today():
        raise HTTPException(
            status.HTTP_400_BAD_REQUEST,
            "Non puoi creare un evento con una data passata",
        )

    event = Event(
        title=title,
        description=description or None,
        event_date=event_date,
        event_time=event_time,
        location=location,
        image_url=save_image(image, db),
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
    """Elimina un evento solo se non ha prenotazioni collegate."""
    with serialized_write(db):
        event = lock_row(db, Event, event_id)
        if event is None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Evento non trovato")

        booking_id = db.scalar(
            select(EventBooking.id).where(EventBooking.event_id == event_id).limit(1)
        )
        if booking_id is not None:
            raise HTTPException(
                status.HTTP_409_CONFLICT,
                "Impossibile eliminare: l'evento ha prenotazioni collegate",
            )

        image_url = event.image_url
        delete_image_record(image_url, db)
        db.delete(event)
        db.commit()
    delete_image(image_url)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


# Consultazione e annullamento delle prenotazioni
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
    """L'utente annulla le proprie prenotazioni; l'admin può annullarle tutte."""
    with serialized_write(db):
        booking = lock_row(db, EventBooking, booking_id)
        if booking is None or (
            booking.user_id != current_user.id and not current_user.is_admin
        ):
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Prenotazione non trovata")
        event = lock_row(db, Event, booking.event_id)
        if event is None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Evento non trovato")
        if event.event_date < date.today():
            raise HTTPException(
                status.HTTP_409_CONFLICT,
                "Non puoi annullare la prenotazione di un evento già svolto",
            )
        event.available_seats += booking.seats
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


# Prenotazione di un posto
@router.post("/{event_id}/bookings", status_code=status.HTTP_201_CREATED)
def book_event(
    event_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Prenota un posto per l'utente loggato: un solo posto a persona per evento."""
    with serialized_write(db):
        user = lock_current_user(db, current_user.id)
        event = lock_row(db, Event, event_id)
        if event is None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Evento non trovato")
        if event.event_date < date.today():
            raise HTTPException(
                status.HTTP_409_CONFLICT, "Non puoi prenotare un evento già svolto"
            )

        already_booked = db.scalar(
            select(EventBooking).where(
                EventBooking.user_id == user.id,
                EventBooking.event_id == event_id,
            )
        )
        if already_booked is not None:
            raise HTTPException(
                status.HTTP_409_CONFLICT, "Hai già prenotato un posto per questo evento"
            )

        if event.available_seats <= 0:
            raise HTTPException(status.HTTP_409_CONFLICT, "Nessun posto disponibile")

        event.available_seats -= 1
        db.add(EventBooking(user_id=user.id, event_id=event_id, seats=1))
        db.commit()
    return {"event_id": event_id, "seats": 1}
