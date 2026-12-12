import base64
import hashlib
import hmac
import os
import secrets
from datetime import datetime, timedelta, timezone

import jwt

# Chiave per firmare i token. In produzione va impostata come variabile d'ambiente;
# se manca ne usiamo una casuale (i token si invalidano a ogni riavvio del server).
SECRET_KEY = os.environ.get("SECRET_KEY") or secrets.token_urlsafe(32)
ALGORITHM = "HS256"
ACCESS_TOKEN_MINUTES = 60
REGISTRATION_TOKEN_HOURS = 2
PASSWORD_RESET_MINUTES = 30
# Il token di conferma porta uno scopo: così non può essere usato come token di accesso e viceversa
REGISTRATION_PURPOSE = "email_registration"
PASSWORD_RESET_PURPOSE = "password_reset"

# Parametri scrypt (N, r, p): costo di CPU/memoria contro attacchi brute-force
_N, _R, _P = 2**14, 8, 1


def hash_password(password: str) -> str:
    salt = os.urandom(16)
    digest = hashlib.scrypt(password.encode(), salt=salt, n=_N, r=_R, p=_P)
    return "scrypt${}${}".format(
        base64.b64encode(salt).decode(), base64.b64encode(digest).decode()
    )


def verify_password(password: str, stored: str) -> bool:
    try:
        _, salt_b64, digest_b64 = stored.split("$")
        salt = base64.b64decode(salt_b64)
        expected = base64.b64decode(digest_b64)
    except ValueError:
        return False
    digest = hashlib.scrypt(password.encode(), salt=salt, n=_N, r=_R, p=_P)
    return hmac.compare_digest(digest, expected)


def create_access_token(user_id: int) -> str:
    payload = {
        "sub": str(user_id),
        "exp": datetime.now(timezone.utc) + timedelta(minutes=ACCESS_TOKEN_MINUTES),
    }
    return jwt.encode(payload, SECRET_KEY, algorithm=ALGORITHM)


def create_registration_token(data: dict) -> str:
    """Token del link di conferma: contiene i dati di registrazione, l'utente non esiste ancora."""
    payload = {
        "purpose": REGISTRATION_PURPOSE,
        "data": data,
        "exp": datetime.now(timezone.utc) + timedelta(hours=REGISTRATION_TOKEN_HOURS),
    }
    return jwt.encode(payload, SECRET_KEY, algorithm=ALGORITHM)


def _password_fingerprint(hashed_password: str) -> str:
    """Impronta dell'hash attuale: cambiando password il vecchio token di reset non vale più."""
    return hashlib.sha256(hashed_password.encode()).hexdigest()


def create_password_reset_token(user_id: int, hashed_password: str) -> str:
    payload = {
        "purpose": PASSWORD_RESET_PURPOSE,
        "sub": str(user_id),
        "pwd": _password_fingerprint(hashed_password),
        "exp": datetime.now(timezone.utc) + timedelta(minutes=PASSWORD_RESET_MINUTES),
    }
    return jwt.encode(payload, SECRET_KEY, algorithm=ALGORITHM)


def decode_password_reset_token(token: str, hashed_password: str) -> int | None:
    """Restituisce l'id utente se il token di reset è valido e la password non è cambiata da quando è stato emesso."""
    payload = _decode_reset_payload(token)
    if payload is None:
        return None
    if not hmac.compare_digest(payload.get("pwd", ""), _password_fingerprint(hashed_password)):
        return None
    return payload["sub_id"]


def reset_token_user_id(token: str) -> int | None:
    """Id utente contenuto nel token di reset, senza controllare la password: va poi verificato con decode_password_reset_token."""
    payload = _decode_reset_payload(token)
    return payload["sub_id"] if payload else None


def _decode_reset_payload(token: str) -> dict | None:
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        if payload.get("purpose") != PASSWORD_RESET_PURPOSE:
            return None
        payload["sub_id"] = int(payload["sub"])
        return payload
    except (jwt.PyJWTError, KeyError, TypeError, ValueError):
        return None


def decode_access_token(token: str) -> int | None:
    """Restituisce l'id utente, oppure None se il token non è valido, è scaduto o è un token di conferma."""
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        if "purpose" in payload:
            return None
        return int(payload["sub"])
    except (jwt.PyJWTError, KeyError, ValueError):
        return None


def decode_registration_token(token: str) -> dict | None:
    """Restituisce i dati di registrazione del link di conferma, oppure None se non è valido o è scaduto."""
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        if payload.get("purpose") != REGISTRATION_PURPOSE:
            return None
        return payload["data"]
    except (jwt.PyJWTError, KeyError, TypeError):
        return None
