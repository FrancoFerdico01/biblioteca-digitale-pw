import os
from collections.abc import Iterator
from contextlib import contextmanager
from pathlib import Path
from typing import TypeVar

from dotenv import load_dotenv
from fastapi import HTTPException
from sqlalchemy import create_engine
from sqlalchemy.engine import make_url
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

BACKEND_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BACKEND_DIR / ".env")


# Configurazione della connessione
def database_url():
    """Valida l'ambiente e restituisce l'URL per SQLite o PostgreSQL."""
    environment = os.environ.get("APP_ENV", "development").strip().lower()
    if environment not in {"development", "production"}:
        raise ValueError("APP_ENV deve essere development oppure production")

    value = os.environ.get("DATABASE_URL", "").strip()
    if not value:
        if environment == "production":
            raise ValueError("DATABASE_URL è obbligatoria in produzione")
        value = f"sqlite:///{BACKEND_DIR / 'biblioteca.db'}"

    if value.startswith("postgres://"):
        value = "postgresql+psycopg://" + value[len("postgres://"):]
    elif value.startswith("postgresql://"):
        value = "postgresql+psycopg://" + value[len("postgresql://"):]

    url = make_url(value)
    if url.drivername not in {"sqlite", "postgresql+psycopg"}:
        raise ValueError("DATABASE_URL deve usare SQLite o PostgreSQL con psycopg")
    if environment == "production" and url.get_backend_name() != "postgresql":
        raise ValueError("In produzione DATABASE_URL deve usare PostgreSQL")
    return url


# Engine e sessioni
url = database_url()
engine = create_engine(
    url,
    pool_pre_ping=True,
    connect_args=(
        {"check_same_thread": False} if url.get_backend_name() == "sqlite" else {}
    ),
)

SessionLocal = sessionmaker(bind=engine, autoflush=False)


# Base condivisa dai modelli
class Base(DeclarativeBase):
    """Classe madre di tutti i modelli (le tabelle)."""


Model = TypeVar("Model", bound=Base)


# Gestione delle scritture simultanee
@contextmanager
def serialized_write(db: Session) -> Iterator[None]:
    """Riserva la scrittura su SQLite e annulla sugli errori HTTP o del database."""
    try:
        if db.get_bind().dialect.name == "sqlite":
            db.connection().exec_driver_sql("BEGIN IMMEDIATE")
        yield
    except (HTTPException, SQLAlchemyError):
        db.rollback()
        raise


def lock_row(db: Session, model: type[Model], row_id: int) -> Model | None:
    """Rilegge la riga con FOR UPDATE dove supportato e su SQLite serve serialized_write."""
    return db.get(model, row_id, with_for_update=True, populate_existing=True)


# Sessione per le richieste API
def get_db():
    """Fornisce una sessione alla richiesta e la chiude sempre alla fine."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
