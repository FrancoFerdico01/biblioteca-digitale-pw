# biblioteca-digitale-pw
Project Work per Laurea Triennale in Informatica per le aziende digitali L-31 - A.A 2026-2027

## Avvio in locale

Requisiti: Python 3.13 e Node.js con npm. Per il frontend usa Node.js
20.19 o successivo della serie 20, 22.13 o successivo della serie 22,
oppure Node.js 24 o successivo. Node.js 16 non è compatibile con Vite.

### 1. Backend

Dalla cartella `backend/`:

```powershell
python -m venv .venv
.\.venv\Scripts\pip install -r requirements.txt
```

Crea il file `backend/.env` copiando `backend/.env.example` e imposta:

- `ADMIN_EMAIL` e `ADMIN_PASSWORD`: credenziali dell'account amministratore.
- `SECRET_KEY`: una chiave casuale, generabile con
  `.\.venv\Scripts\python.exe -c "import secrets; print(secrets.token_urlsafe(32))"`.

Avvia il server (API su `http://localhost:8000`):

```powershell
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload
```

In locale viene usato SQLite (`backend/biblioteca.db`), creato automaticamente insieme
alle tabelle. Al primo avvio di un database senza libri né eventi, il backend importa
libri ed eventi di esempio da `frontend/src/data/`. L'importazione viene registrata
nel database e non viene ripetuta, anche se in seguito il catalogo viene svuotato.
Un database esistente con libri o eventi viene mantenuto senza modifiche.
Date e immagini non vengono sovrascritte dai JSON agli avvii successivi.
Il comando `.\.venv\Scripts\python.exe seed_catalog.py` segue le stesse regole.
Gli utenti del JSON non vengono importati.
Gli eventi con data passata vengono eliminati automaticamente quando si accede
alle API degli eventi, anche se erano stati importati dai JSON.

Le immagini di esempio si trovano in `frontend/public/images/books/` e
`frontend/public/images/events/` e vengono servite dal frontend.
In locale le immagini caricate dai form restano nella cartella `backend/uploads/`.

### 2. Frontend

Dalla cartella `frontend/`, in un altro terminale:

```powershell
node --version
npm install
npm run dev
```

Se usi nvm per Windows e hai già installato Node.js 22.21.1, selezionalo
con `nvm use 22.21.1` prima di avviare il frontend. Se il terminale continua
a mostrare una versione diversa, riaprilo e verifica `node --version`.

L'app è disponibile su `http://localhost:5173`. Se il backend gira su un indirizzo diverso da `http://localhost:8000`, imposta la variabile `VITE_API_URL` in `frontend/.env`.

### Registrazione

Sono richiesti nome, cognome, email valida e non già registrata, telefono e password.
Il telefono deve contenere 6–15 cifre e al massimo 20 caratteri, con `+` iniziale,
spazi, trattini e parentesi facoltativi. La password deve avere 8–128 caratteri e
non può essere composta solo da spazi; non sono richieste categorie di caratteri specifiche.

## Deploy online

- Frontend React su [Vercel](https://biblioteca-digitale-pw.vercel.app/).
- Backend FastAPI su [Render](https://biblioteca-digitale-pw.onrender.com).
- Database PostgreSQL su Neon.

Il database PostgreSQL online e il database SQLite locale sono indipendenti: utenti,
prestiti, prenotazioni e altre modifiche non vengono sincronizzati. Entrambi possono
essere inizializzati dagli stessi JSON secondo le regole descritte sopra. Nell'area
admin, la sezione Community mostra gli utenti registrati, escluso l'amministratore.

### Backend su Render

Il servizio usa il repository completo, branch `main`, runtime Python 3 e
**Root Directory vuota**: il backend deve poter leggere anche i JSON in
`frontend/src/data/`. Per ricreare la configurazione:

| Impostazione | Valore |
| --- | --- |
| Build Command | `pip install -r backend/requirements.txt` |
| Start Command | `uvicorn app.main:app --app-dir backend --host 0.0.0.0 --port $PORT` |

Nella sezione **Environment** del servizio imposta:

| Variabile | Valore |
| --- | --- |
| `PYTHON_VERSION` | `3.13.5` |
| `APP_ENV` | `production` |
| `DATABASE_URL` | Stringa di connessione Neon completa dei parametri SSL |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Credenziali dell'amministratore |
| `SECRET_KEY` | Chiave casuale stabile per firmare i token |

Le credenziali vanno inserite nelle impostazioni di Render, mai nel repository.
Con `APP_ENV=production`, l'avvio fallisce se `DATABASE_URL` manca o non indica
PostgreSQL. Le tabelle mancanti vengono create all'avvio, ma per modificare lo
schema esistente occorreranno migrazioni. Se i JSON mancano durante la prima
inizializzazione di un database vuoto, l'avvio segnala un errore.
Un database esistente senza indicatore di inizializzazione e senza libri né eventi
viene considerato vuoto e inizializzato.

Con `APP_ENV=production` le nuove immagini caricate sono salvate nella tabella
`uploaded_images` del database PostgreSQL e servite dall'API tramite `/uploads/`.
La tabella viene creata all'avvio: l'utente del database deve poterla creare.
Prima del deploy esegui un backup del database. Le immagini precedentemente
salvate sul disco temporaneo di Render non vengono importate automaticamente:
se i file sono ancora presenti restano visibili finché quel disco è disponibile;
quelli già persi devono essere ricaricati. Le immagini iniziali del catalogo
continuano a essere servite dal frontend.

Per verificare che il backend risponda, apri
[`/health`](https://biblioteca-digitale-pw.onrender.com/health). La risposta
`{"status":"ok"}` conferma che il servizio risponde, ma non verifica il database.

### Frontend su Vercel

Nelle **Environment Variables** del progetto Vercel, per l'ambiente Production:

```text
VITE_API_URL=https://biblioteca-digitale-pw.onrender.com
```

Il valore è pubblico e non contiene credenziali. Dopo averlo modificato occorre
eseguire un nuovo deploy del frontend. Se il dominio del frontend cambia, va
aggiornato anche l'elenco delle origini CORS nel backend.

### Limiti del prototipo

Il servizio gratuito Render si sospende dopo un periodo di inattività: la prima
richiesta successiva può essere lenta. Le immagini su Neon occupano spazio nel
database, condiviso con gli altri dati; il limite per ogni upload è di 5 MB.
