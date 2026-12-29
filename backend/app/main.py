import os
from pathlib import Path

from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from sqlalchemy import inspect, select, text

# Le variabili servono anche ai moduli importati qui sotto.
load_dotenv(Path(__file__).resolve().parent.parent / ".env")

from . import models  # noqa: F401  (serve per registrare le tabelle su Base)
from .database import Base, SessionLocal, engine
from .models import User
from .routers import auth, books, events, loans, reviews, users
from .security import hash_password
from .catalog_seed import seed_catalog
from .uploads import UPLOAD_DIR, router as uploads_router, use_database_storage

# Preparazione del database
Base.metadata.create_all(bind=engine)


def add_missing_user_columns():
    """Aggiunge le colonne mancanti agli archivi creati con versioni precedenti."""
    columns = {column["name"] for column in inspect(engine).get_columns("users")}
    if "is_verified" not in columns:
        with engine.begin() as connection:
            # Gli account esistenti restano verificati.
            connection.execute(
                text("ALTER TABLE users ADD COLUMN is_verified BOOLEAN NOT NULL DEFAULT TRUE")
            )
    if "last_login" not in columns:
        with engine.begin() as connection:
            connection.execute(
                text("ALTER TABLE users ADD COLUMN last_login TIMESTAMP")
            )


def add_missing_loan_columns():
    """Aggiunge le colonne di conferma ricezione agli archivi prestiti esistenti."""
    columns = {column["name"] for column in inspect(engine).get_columns("loans")}
    for name in ("cancelled_at", "received_at"):
        if name not in columns:
            with engine.begin() as connection:
                connection.execute(text(f"ALTER TABLE loans ADD COLUMN {name} TIMESTAMP"))


# Account amministratore
def ensure_admin():
    """Crea o aggiorna l'account indicato nelle variabili d'ambiente."""
    email = os.environ.get("ADMIN_EMAIL", "").strip().lower()
    password = os.environ.get("ADMIN_PASSWORD", "")
    if not email or not password:
        return
    with SessionLocal() as db:
        admin = db.scalar(select(User).where(User.email == email))
        if admin is None:
            admin = User(first_name="Amministratore", last_name="Biblioteca", email=email)
            db.add(admin)
        admin.hashed_password = hash_password(password)
        admin.is_admin = True
        admin.is_verified = True
        db.commit()


# Inizializzazione dei dati
add_missing_user_columns()
add_missing_loan_columns()
ensure_admin()
seed_catalog()

# Applicazione e origini autorizzate
app = FastAPI(title="Biblioteca Digitale API")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "https://biblioteca-digitale-pw.vercel.app",
    ],
    allow_methods=["GET", "POST", "PUT", "DELETE"],
    allow_headers=["Authorization", "Content-Type"],
)

# Registrazione delle API
app.include_router(auth.router)
app.include_router(books.router)
app.include_router(events.router)
app.include_router(loans.router)
app.include_router(reviews.router)
app.include_router(users.router)

# Immagini caricate
if use_database_storage():
    app.include_router(uploads_router)
else:
    UPLOAD_DIR.mkdir(exist_ok=True)
    app.mount("/uploads", StaticFiles(directory=UPLOAD_DIR), name="uploads")


# Verifica della disponibilità del servizio
@app.get("/health")
def health():
    return {"status": "ok"}
