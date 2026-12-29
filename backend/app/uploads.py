import os
import re
import uuid
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException, Request, Response, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy import delete
from sqlalchemy.orm import Session

from .database import get_db
from .models import UploadedImage

UPLOAD_DIR = Path(__file__).resolve().parent.parent / "uploads"
MAX_IMAGE_BYTES = 5 * 1024 * 1024
ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp", ".gif"}
IMAGE_MEDIA_TYPES = {
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
    ".webp": "image/webp",
    ".gif": "image/gif",
}
router = APIRouter(prefix="/uploads", tags=["uploads"])


def use_database_storage() -> bool:
    return os.environ.get("APP_ENV", "development").strip().lower() == "production"


def save_image(file: UploadFile | None, db: Session) -> str | None:
    """Prepara l'immagine insieme al libro o all'evento che la usa."""
    if file is None or not file.filename:
        return None

    # Il controllo riguarda l'estensione, non il contenuto del file.
    extension = Path(file.filename).suffix.lower()
    if extension not in ALLOWED_EXTENSIONS:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Formato immagine non supportato")

    content = file.file.read(MAX_IMAGE_BYTES + 1)
    if len(content) > MAX_IMAGE_BYTES:
        raise HTTPException(
            status.HTTP_400_BAD_REQUEST, "Immagine troppo grande (massimo 5 MB)"
        )

    filename = f"{uuid.uuid4().hex}{extension}"
    if use_database_storage():
        db.add(UploadedImage(filename=filename, content=content))
    else:
        UPLOAD_DIR.mkdir(exist_ok=True)
        (UPLOAD_DIR / filename).write_bytes(content)
    return f"/uploads/{filename}"


def delete_image_record(image_url: str | None, db: Session) -> None:
    """Elimina l'immagine dal database nella stessa transazione del catalogo."""
    if use_database_storage() and image_url and image_url.startswith("/uploads/"):
        filename = image_url.removeprefix("/uploads/")
        db.execute(delete(UploadedImage).where(UploadedImage.filename == filename))


def delete_image(image_url: str | None) -> None:
    """Rimuove un'immagine caricata, lasciando invariati gli altri URL."""
    if not image_url or not image_url.startswith("/uploads/"):
        return
    (UPLOAD_DIR / Path(image_url).name).unlink(missing_ok=True)


@router.api_route("/{filename}", methods=["GET", "HEAD"])
def get_image(filename: str, request: Request, db: Session = Depends(get_db)):
    """Restituisce un'immagine salvata nel database di produzione."""
    if not re.fullmatch(r"[0-9a-f]{32}\.(?:jpg|jpeg|png|webp|gif)", filename):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Immagine non trovata")

    image = db.get(UploadedImage, filename)
    if image is None:
        # Le vecchie immagini restano visibili finché esistono sul disco di Render.
        legacy_file = UPLOAD_DIR / filename
        if legacy_file.is_file():
            return FileResponse(legacy_file, headers={"X-Content-Type-Options": "nosniff"})
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Immagine non trovata")

    content = image.content
    headers = {"X-Content-Type-Options": "nosniff"}
    if request.method == "HEAD":
        headers["Content-Length"] = str(len(content))
    return Response(
        content=b"" if request.method == "HEAD" else content,
        media_type=IMAGE_MEDIA_TYPES[Path(filename).suffix],
        headers=headers,
    )
