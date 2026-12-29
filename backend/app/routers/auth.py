import sqlite3
from datetime import datetime, timezone

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from ..database import get_db
from ..dependencies import get_current_user
from ..mailer import (
    password_reset_link,
    send_password_reset_email,
    send_verification_email,
    verification_link,
)
from ..models import UsedRegistrationToken, User
from ..schemas import (
    EmailVerificationIn,
    ForgotPasswordIn,
    PasswordResetIn,
    Token,
    UserCreate,
    UserLogin,
    UserOut,
)
from ..security import (
    create_access_token,
    create_password_reset_token,
    create_registration_token,
    decode_password_reset_token,
    decode_registration_token,
    hash_password,
    reset_token_user_id,
    verify_password,
)

router = APIRouter(prefix="/auth", tags=["auth"])

# Anche per un'email inesistente viene verificato un hash, senza saltare il controllo della password.
_DUMMY_HASH = hash_password("password-finta")


# Registrazione e conferma email
@router.post("/register", status_code=status.HTTP_202_ACCEPTED)
def register(
    data: UserCreate, background_tasks: BackgroundTasks, db: Session = Depends(get_db)
):
    if db.scalar(select(User).where(User.email == data.email)):
        raise HTTPException(status.HTTP_409_CONFLICT, "Email già registrata")

    # L'utente non viene salvato ora, l'account nasce solo alla conferma
    pending = {
        "first_name": data.first_name,
        "last_name": data.last_name,
        "email": data.email,
        "phone": data.phone,
        "hashed_password": hash_password(data.password),
    }
    link = verification_link(create_registration_token(pending))
    background_tasks.add_task(send_verification_email, data.email, data.first_name, link)
    return {"message": "Richiesta di registrazione ricevuta"}


@router.post("/verify-email")
def verify_email(data: EmailVerificationIn, db: Session = Depends(get_db)):
    decoded = decode_registration_token(data.token)
    if decoded is None:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Link non valido o scaduto")
    pending = decoded["data"]

    # Il link vale una sola volta: anche se l'account è stato poi eliminato non va riusato
    if db.get(UsedRegistrationToken, decoded["jti"]) is not None:
        # Se l'account esiste la conferma è già avvenuta, altrimenti il link è esaurito
        if db.scalar(select(User).where(User.email == pending["email"])):
            return {"message": "Email già confermata"}
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Link già utilizzato")

    db.add(UsedRegistrationToken(jti=decoded["jti"]))
    db.add(User(**pending, is_verified=True))
    try:
        db.commit()
    except IntegrityError as error:
        db.rollback()
        # Due conferme contemporanee possono aver creato lo stesso account.
        unique_violation = (
            getattr(error.orig, "sqlite_errorcode", None) == sqlite3.SQLITE_CONSTRAINT_UNIQUE
            or getattr(error.orig, "sqlstate", None) == "23505"
        )
        if unique_violation and db.scalar(
            select(User).where(User.email == pending["email"])
        ):
            return {"message": "Email già confermata"}
        raise
    return {"message": "Email confermata"}


# Accesso e profilo
@router.post("/login", response_model=Token)
def login(data: UserLogin, db: Session = Depends(get_db)):
    user = db.scalar(select(User).where(User.email == data.email))
    stored_hash = user.hashed_password if user else _DUMMY_HASH
    password_ok = verify_password(data.password, stored_hash)

    # Stesso messaggio per email inesistente e password errata
    if user is None or not password_ok:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Credenziali non valide")
    if not user.is_verified:
        raise HTTPException(
            status.HTTP_403_FORBIDDEN,
            "Email non ancora confermata: controlla la tua casella di posta",
        )
    user.last_login = datetime.now(timezone.utc)
    db.commit()
    return Token(access_token=create_access_token(user.id))


@router.get("/me", response_model=UserOut)
def me(current_user: User = Depends(get_current_user)):
    return current_user


# Recupero e modifica della password
@router.post("/forgot-password")
def forgot_password(
    data: ForgotPasswordIn, background_tasks: BackgroundTasks, db: Session = Depends(get_db)
):
    user = db.scalar(select(User).where(User.email == data.email))
    if user is not None:
        token = create_password_reset_token(user.id, user.hashed_password)
        link = password_reset_link(token)
        background_tasks.add_task(
            send_password_reset_email, user.email, user.first_name, link
        )
    # Stessa risposta con o senza account
    return {"message": "Se l'email è registrata, riceverai un link per reimpostare la password"}


@router.post("/reset-password")
def reset_password(data: PasswordResetIn, db: Session = Depends(get_db)):
    # Il token contiene l'id utente, lo cerchiamo per verificare il token contro il suo hash attuale
    user_id = reset_token_user_id(data.token)
    user = db.get(User, user_id) if user_id is not None else None
    if user is None or decode_password_reset_token(data.token, user.hashed_password) is None:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Link non valido o scaduto")

    user.hashed_password = hash_password(data.password)
    # Aprire il link inviato all'email dimostra che la casella è dell'utente, l'email è confermata
    user.is_verified = True
    db.commit()
    return {"message": "Password aggiornata"}
