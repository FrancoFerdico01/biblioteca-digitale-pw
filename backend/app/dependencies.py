from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from .database import get_db, lock_row
from .models import User
from .security import decode_access_token

bearer_scheme = HTTPBearer()


# Autenticazione e autorizzazioni
def _unauthorized() -> HTTPException:
    return HTTPException(
        status.HTTP_401_UNAUTHORIZED,
        "Token non valido o scaduto",
        headers={"WWW-Authenticate": "Bearer"},
    )


def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> User:
    """Legge il token dall'header Authorization e restituisce l'utente corrispondente."""
    user_id = decode_access_token(credentials.credentials)
    user = db.get(User, user_id) if user_id is not None else None
    if user is None:
        raise _unauthorized()
    return user


def get_current_admin(user: User = Depends(get_current_user)) -> User:
    """Consente l'accesso solo agli amministratori."""
    if not user.is_admin:
        raise HTTPException(
            status.HTTP_403_FORBIDDEN, "Operazione riservata all'amministratore"
        )
    return user


# Utente nelle operazioni concorrenti
def lock_current_user(db: Session, user_id: int) -> User:
    """Rilegge l'utente nella transazione protetta e verifica che esista ancora."""
    user = lock_row(db, User, user_id)
    if user is None:
        raise _unauthorized()
    return user
