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
.\.venv\Scripts\uvicorn app.main:app --reload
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

### Database online con Neon

Il database online PostgreSQL e quello SQLite locale sono indipendenti e non si
sincronizzano. Per configurare il servizio che ospita il backend:

1. Installa le dipendenze da `backend/requirements.txt`.
2. Imposta `APP_ENV=production` e `DATABASE_URL` con la stringa di connessione
   Neon, inclusi i parametri SSL forniti da Neon. Configura anche `SECRET_KEY`,
   `ADMIN_EMAIL` e `ADMIN_PASSWORD` nelle variabili d'ambiente del servizio.
   Non inserire credenziali nel repository.
3. Pubblica il backend insieme ai JSON `frontend/src/data/books.json` e
   `frontend/src/data/events.json`, mantenendo la struttura delle cartelle.
   Se l'hosting usa `backend/` come directory radice, occorre invece includere
   l'intero repository per rendere disponibili i JSON.
4. Avvia FastAPI, ad esempio dalla radice del repository con
   `uvicorn app.main:app --app-dir backend --host 0.0.0.0 --port 8000`
   (usa la porta richiesta dall'hosting).
5. Configura `VITE_API_URL` nel frontend online con l'indirizzo del backend e
   ricompila il frontend. Autorizza anche la sua origine nella configurazione CORS
   del backend se diversa da quelle già previste.

In produzione l'avvio fallisce se `DATABASE_URL` manca o non indica PostgreSQL.
Le tabelle mancanti vengono create all'avvio; per modifiche future allo schema
esistente occorrerà usare migrazioni. I JSON sono necessari alla prima
inizializzazione di un database vuoto: se mancano, l'avvio segnala l'errore.
Un'installazione esistente senza indicatore di inizializzazione e senza libri né
eventi viene considerata vuota e inizializzata.

Le immagini caricate dagli utenti vengono salvate in `backend/uploads/`, non in
Neon: per mantenerle online serve un volume persistente o uno storage esterno.
Neon non ospita il backend FastAPI.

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
