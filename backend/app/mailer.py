import logging
import os
import smtplib
from email.message import EmailMessage

logger = logging.getLogger(__name__)


def verification_link(token: str) -> str:
    base_url = os.environ.get("FRONTEND_URL", "http://localhost:5173").rstrip("/")
    return f"{base_url}/verify-email?token={token}"


def send_verification_email(to: str, first_name: str, link: str) -> None:
    """Invia il link di conferma via SMTP (variabili SMTP_* nel .env)."""
    body = (
        f"Ciao {first_name},\n\n"
        "grazie per esserti registrato alla Biblioteca Digitale.\n"
        f"Per confermare la registrazione apri questo link (valido 2 ore):\n{link}\n\n"
        "Se non sei stato tu a registrarti, ignora questo messaggio."
    )
    host = os.environ.get("SMTP_HOST", "").strip()
    if not host:
        if os.environ.get("APP_ENV", "development").strip().lower() == "development":
            # Sviluppo locale senza SMTP: il link viene mostrato nel log del backend
            logger.warning("SMTP non configurato. Link di conferma per %s: %s", to, link)
            return
        logger.error("SMTP non configurato: email di conferma non inviata a %s", to)
        return

    message = EmailMessage()
    message["Subject"] = "Conferma la tua registrazione alla Biblioteca Digitale"
    message["From"] = os.environ.get("SMTP_FROM", "no-reply@bibliotecadigitale.it")
    message["To"] = to
    message.set_content(body)

    port = int(os.environ.get("SMTP_PORT", "587"))
    with smtplib.SMTP(host, port, timeout=10) as smtp:
        smtp.starttls()
        smtp_user = os.environ.get("SMTP_USER", "").strip()
        if smtp_user:
            smtp.login(smtp_user, os.environ.get("SMTP_PASSWORD", ""))
        smtp.send_message(message)
