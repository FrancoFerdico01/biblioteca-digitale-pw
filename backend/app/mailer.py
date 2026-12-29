import json
import logging
import os
import smtplib
import urllib.request
from email.message import EmailMessage
from email.utils import formataddr

logger = logging.getLogger(__name__)

BREVO_API_URL = "https://api.brevo.com/v3/smtp/email"
SENDER_NAME = "Biblioteca Digitale"


# Link per conferma email e recupero password
def verification_link(token: str) -> str:
    base_url = os.environ.get("FRONTEND_URL", "http://localhost:5173").rstrip("/")
    return f"{base_url}/verify-email?token={token}"


def password_reset_link(token: str) -> str:
    base_url = os.environ.get("FRONTEND_URL", "http://localhost:5173").rstrip("/")
    return f"{base_url}/reset-password?token={token}"


# Messaggi per l'account
def send_verification_email(to: str, first_name: str, link: str) -> None:
    body = (
        f"Ciao {first_name},\n\n"
        "grazie per esserti registrato alla Biblioteca Digitale.\n"
        f"Per confermare la registrazione apri questo link (valido 2 ore):\n{link}\n\n"
        "Se non sei stato tu a registrarti, ignora questo messaggio."
    )
    _send_email(to, "Conferma la tua registrazione alla Biblioteca Digitale", body, link)


def send_password_reset_email(to: str, first_name: str, link: str) -> None:
    body = (
        f"Ciao {first_name},\n\n"
        "abbiamo ricevuto una richiesta di reimpostazione della password per il tuo account.\n"
        f"Per scegliere una nuova password apri questo link (valido 30 minuti):\n{link}\n\n"
        "Se non sei stato tu a richiederla, ignora questo messaggio: la password resta invariata."
    )
    _send_email(to, "Reimposta la password della Biblioteca Digitale", body, link)


# Invio tramite Brevo o SMTP
def _send_email(to: str, subject: str, body: str, link: str) -> None:
    """Usa Brevo se configurato, altrimenti il server SMTP."""
    sender = os.environ.get("SMTP_FROM", "no-reply@bibliotecadigitale.it")

    api_key = os.environ.get("BREVO_API_KEY", "").strip()
    if api_key:
        # Via HTTPS (porta 443): Render blocca le porte SMTP in uscita sul piano gratuito
        _send_via_brevo_api(api_key, sender, to, subject, body)
        return

    host = os.environ.get("SMTP_HOST", "").strip()
    if not host:
        if os.environ.get("APP_ENV", "development").strip().lower() == "development":
            # Sviluppo locale senza SMTP: il link viene mostrato nel log del backend
            logger.warning("Invio email non configurato. Link per %s: %s", to, link)
            return
        logger.error("Invio email non configurato: messaggio non inviato a %s", to)
        return

    message = EmailMessage()
    message["Subject"] = subject
    message["From"] = formataddr((SENDER_NAME, sender))
    message["To"] = to
    message.set_content(body)

    port = int(os.environ.get("SMTP_PORT", "587"))
    with smtplib.SMTP(host, port, timeout=10) as smtp:
        smtp.starttls()
        smtp_user = os.environ.get("SMTP_USER", "").strip()
        if smtp_user:
            smtp.login(smtp_user, os.environ.get("SMTP_PASSWORD", ""))
        smtp.send_message(message)


# Invio tramite API Brevo
def _send_via_brevo_api(
    api_key: str, sender: str, to: str, subject: str, body: str
) -> None:
    payload = {
        "sender": {"name": SENDER_NAME, "email": sender},
        "to": [{"email": to}],
        "subject": subject,
        "textContent": body,
    }
    request = urllib.request.Request(
        BREVO_API_URL,
        data=json.dumps(payload).encode("utf-8"),
        headers={
            "api-key": api_key,
            "content-type": "application/json",
            "accept": "application/json",
        },
        method="POST",
    )
    with urllib.request.urlopen(request, timeout=10) as response:
        response.read()
