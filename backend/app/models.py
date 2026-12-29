from datetime import datetime, timezone

from sqlalchemy import (
    Boolean,
    Column,
    Date,
    DateTime,
    ForeignKey,
    Integer,
    LargeBinary,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import relationship

from .database import Base


# Inizializzazione del catalogo
class CatalogSeed(Base):
    """Registra l'avvenuta inizializzazione dei dati di esempio."""

    __tablename__ = "catalog_seed"

    name = Column(String(50), primary_key=True)


# Immagini caricate in produzione
class UploadedImage(Base):
    __tablename__ = "uploaded_images"

    filename = Column(String(64), primary_key=True)
    content = Column(LargeBinary, nullable=False)


# Token di conferma registrazione già usati: un link vale una sola volta,
# anche dopo l'eliminazione dell'account creato.
class UsedRegistrationToken(Base):
    __tablename__ = "used_registration_tokens"

    jti = Column(String(64), primary_key=True)


# Utenti
class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    first_name = Column(String, nullable=False)
    last_name = Column(String, nullable=False)
    email = Column(String(255), unique=True, nullable=False)
    phone = Column(String(20), nullable=True)
    created_at = Column(
        DateTime, nullable=False, default=lambda: datetime.now(timezone.utc)
    )
    hashed_password = Column(String, nullable=False)
    is_admin = Column(Boolean, nullable=False, default=False)
    # Il login è consentito solo dopo la conferma dell'email
    is_verified = Column(Boolean, nullable=False, default=False)
    # Ultimo login riuscito, None finché l'utente non accede
    last_login = Column(DateTime, nullable=True)


# Libri e prestiti
class Book(Base):
    __tablename__ = "books"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String(200), nullable=False)
    author = Column(String(120), nullable=False)
    isbn = Column(String(20), nullable=True)
    year = Column(Integer, nullable=True)
    genre = Column(String(80), nullable=True)
    description = Column(Text, nullable=True)
    pickup_location = Column(String(200), nullable=True)
    image_url = Column(String(255), nullable=True)
    total_copies = Column(Integer, nullable=False, default=1)
    available_copies = Column(Integer, nullable=False, default=1)


class Loan(Base):
    """Prenotazione e prestito coincidono, il prestito è attivo finché returned_at è vuoto.

    Se l'utente annulla il prestito, il libro risulta restituito ma in attesa di
    conferma di ricezione (cancelled_at valorizzato, received_at vuoto): la copia
    torna disponibile solo quando l'admin conferma la ricezione.
    """

    __tablename__ = "loans"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    book_id = Column(Integer, ForeignKey("books.id"), nullable=False, index=True)
    start_date = Column(Date, nullable=False)
    due_date = Column(Date, nullable=False)
    returned_at = Column(DateTime, nullable=True)
    cancelled_at = Column(DateTime, nullable=True)
    received_at = Column(DateTime, nullable=True)

    book = relationship("Book")
    user = relationship("User")


# Eventi e prenotazioni
class Event(Base):
    __tablename__ = "events"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String(200), nullable=False)
    description = Column(Text, nullable=True)
    event_date = Column(Date, nullable=False)
    event_time = Column(String(10), nullable=False)
    location = Column(String(200), nullable=False)
    image_url = Column(String(255), nullable=True)
    total_seats = Column(Integer, nullable=False)
    available_seats = Column(Integer, nullable=False)


class EventBooking(Base):
    __tablename__ = "event_bookings"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    event_id = Column(Integer, ForeignKey("events.id"), nullable=False, index=True)
    seats = Column(Integer, nullable=False, default=1)
    created_at = Column(
        DateTime, nullable=False, default=lambda: datetime.now(timezone.utc)
    )

    event = relationship("Event")
    user = relationship("User")


# Recensioni e feedback
class Review(Base):
    """Recensione di un libro, di un evento o feedback generale sul sito."""

    __tablename__ = "reviews"
    __table_args__ = (
        UniqueConstraint("user_id", "kind", "target_id", name="uq_review_user_target"),
    )

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    kind = Column(String(10), nullable=False)
    # Il feedback sul sito non è associato a un libro o a un evento.
    target_id = Column(Integer, nullable=True)
    rating = Column(Integer, nullable=False)
    comment = Column(Text, nullable=False)
    status = Column(String(10), nullable=False, default="pending")
    created_at = Column(
        DateTime, nullable=False, default=lambda: datetime.now(timezone.utc)
    )
    updated_at = Column(DateTime, nullable=True)

    user = relationship("User")
