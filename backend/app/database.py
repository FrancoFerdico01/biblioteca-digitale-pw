import os
from pathlib import Path

from dotenv import load_dotenv
from sqlalchemy import create_engine
from sqlalchemy.engine import make_url
from sqlalchemy.orm import DeclarativeBase, sessionmaker

BACKEND_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BACKEND_DIR / ".env")


def database_url():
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


url = database_url()
engine = create_engine(
    url,
    pool_pre_ping=True,
    connect_args={"check_same_thread": False} if url.get_backend_name() == "sqlite" else {},
)

# Ogni richiesta HTTP userà una propria sessione
SessionLocal = sessionmaker(bind=engine, autoflush=False)


class Base(DeclarativeBase):
    """Classe madre di tutti i modelli (le tabelle)."""


def get_db():
    """Fornisce una sessione alla richiesta e la chiude sempre alla fine."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
