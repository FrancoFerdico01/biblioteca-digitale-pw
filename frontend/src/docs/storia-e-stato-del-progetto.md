# Biblioteca Digitale: storia e stato del progetto

**Riferimento:** stato dei file locali al 28 dicembre 2026. La cronologia fino
al 13 dicembre è ricavata dai commit Git; la sezione sugli interventi recenti
descrive anche modifiche presenti nel worktree ma non ancora committate. Un
commit o un deploy successivo possono cambiare questa situazione.

Le informazioni sono ricavate dal repository e dalle verifiche svolte durante
lo sviluppo: non costituiscono una verifica completa dell'ambiente di
produzione né ricostruiscono decisioni non registrate.

## 1. Obiettivo del progetto

Biblioteca Digitale è un'applicazione web per consultare un catalogo di libri,
prenotare prestiti e partecipare a eventi. Comprende:

- un'area pubblica per consultazione, ricerca e recensioni approvate;
- un'area personale per prenotazioni, prestiti e recensioni;
- un'area amministrativa per gestire catalogo, eventi, utenti e recensioni;
- un backend che conserva i dati, applica le regole e invia le email legate
  all'account.

Il progetto è organizzato in due parti nello stesso repository:

| Cartella | Contenuto |
| --- | --- |
| [`frontend/`](../../) | Interfaccia React e TypeScript, stile, traduzioni e dati iniziali del catalogo. |
| [`backend/`](../../../backend/) | API FastAPI, modelli, database, invio email e test. |

Il [README principale](../../../README.md) contiene le istruzioni operative per
l'avvio e il deploy. In caso di differenze, verificare sempre anche il codice.

## 2. Evoluzione nella cronologia Git

Questa cronologia riassume i messaggi dei commit principali: non associa ogni
singola funzionalità a una data più precisa di quella registrata da Git.

| Data | Commit | Tappa |
| --- | --- | --- |
| 14–17 ottobre 2026 | `d839148`, `fdf15dc` | Inizializzazione del repository e prima versione del frontend. |
| 19 ottobre | `0f13e1d` | Adattamento responsive della Home per tablet e desktop. |
| 22–23 ottobre | `3505fe8`, `4747287`, `5bc96b8`, `6e6c6ff`, `a15488e`, `a313579`, `74f429f` | Componenti condivisi, pagine di accesso e registrazione, routing, layout amministrativo, modali e configurazione del frontend. |
| 24–30 ottobre | `a0ae02e`, `faa5011`, `2f509d1` | Navigazione inferiore mobile, dashboard e ulteriori pagine amministrative. |
| 9 novembre | `191166d`, `1ad019c` | Introduzione del backend, correzioni frontend e traduzioni. |
| 22–26 novembre | `2202f6f`, `c3424bf`, `63aa372` | Correzioni generali, preparazione del deploy backend e aggiornamento del README. |
| 10 dicembre | `ed6dfee`, `3e2b200`, `14b8724`, `f4ca323` | Annullamento delle prenotazioni, loader, servizio email e correzioni per email e refresh. |
| 12 dicembre | `d9fefab`, `8d35bd3`, `a8b1c99` | Recupero password, rimozione di un file di build generato dal repository, ricerca live, gestione utenti, stato attività e font fluidi. |
| 13 dicembre | `729b4a0` | Recensioni e correzioni generali. |

L'ultimo commit disponibile al momento della stesura è `729b4a0`. Gli
interventi successivi elencati sotto erano presenti localmente e non ancora
committati al momento della verifica.

## 3. Tecnologie e struttura

### Frontend

Il frontend usa React, TypeScript, Vite, React Router, i18next e React Icons.
Gli script disponibili sono definiti in
[`frontend/package.json`](../../package.json): avvio di sviluppo,
typecheck, build, preview e lint.

La struttura principale è:

- [`frontend/src/App.tsx`](../../src/App.tsx): definizione delle rotte;
- [`frontend/src/layouts/`](../../src/layouts/): strutture pubblica,
  autenticazione e amministrazione;
- [`frontend/src/pages/`](../../src/pages/): pagine e componenti
  specifici di una pagina;
- [`frontend/src/components/`](../../src/components/): componenti
  condivisi;
- [`frontend/src/services/api.ts`](../../src/services/api.ts): chiamate
  HTTP e gestione del token;
- [`frontend/src/types/`](../../src/types/): interfacce e type condivisi;
- [`frontend/src/i18n/`](../../src/i18n/): registrazione delle
  traduzioni e messaggi comuni;
- [`frontend/src/data/`](../../src/data/): JSON iniziali di libri ed
  eventi, usati per il seed del database.

### Backend

Il backend usa Python, FastAPI, SQLAlchemy e Pydantic. Le dipendenze sono
elencate in [`backend/requirements.txt`](../../../backend/requirements.txt).

- [`main.py`](../../../backend/app/main.py) crea l'app, registra middleware e router,
  inizializza il database e avvia il seed;
- [`models.py`](../../../backend/app/models.py) definisce i modelli SQLAlchemy;
- [`schemas.py`](../../../backend/app/schemas.py) definisce i dati delle richieste e
  delle risposte;
- [`database.py`](../../../backend/app/database.py) configura database, engine e
  sessioni;
- [`dependencies.py`](../../../backend/app/dependencies.py) controlla utente e
  privilegi amministrativi;
- [`routers/`](../../../backend/app/routers/) contiene gli endpoint per dominio;
- [`mailer.py`](../../../backend/app/mailer.py) gestisce le email;
- [`uploads.py`](../../../backend/app/uploads.py) gestisce immagini caricate;
- [`tests/`](../../../backend/tests/) contiene test Python basati su `unittest`.

## 4. Pagine e navigazione

### Area pubblica

| Percorso | Pagina | Funzione |
| --- | --- | --- |
| `/` | [`Home`](../../src/pages/home/Home.tsx) | Ricerca e consultazione di eventi, libri e recensioni approvate. |
| `/activities` | [`Activities`](../../src/pages/activities/Activities.tsx) | Prestiti, prenotazioni e recensioni personali; per gli ospiti mostra l'invito ad accedere. |
| `/login` | [`Login`](../../src/pages/login/Login.tsx) | Accesso all'account. |
| `/register` | [`Register`](../../src/pages/register/Register.tsx) | Registrazione e richiesta di conferma via email. |
| `/verify-email` | [`VerifyEmail`](../../src/pages/verifyEmail/VerifyEmail.tsx) | Conferma della registrazione tramite token nel link. |
| `/forgot-password` | [`ForgotPassword`](../../src/pages/passwordReset/ForgotPassword.tsx) | Richiesta del link di recupero. |
| `/reset-password` | [`ResetPassword`](../../src/pages/passwordReset/ResetPassword.tsx) | Scelta di una nuova password tramite token. |

La Home carica libri ed eventi, recensioni pubbliche e, se presente un token,
prestiti e prenotazioni dell'utente. Le azioni per gli utenti autenticati
restano disabilitate mentre il relativo stato personale viene verificato o se
la verifica fallisce. Un ospite che prova a prenotare viene indirizzato al
flusso di accesso tramite una modale.

Ricerca e categorie filtrano i contenuti; i link con `#events` e
`#featured-books` riportano alle sezioni corrispondenti. Dopo una prenotazione
o un prestito riusciti, la disponibilità visualizzata viene aggiornata anche
localmente.

In **Le mie attività** l'utente può consultare e annullare i propri prestiti e
le proprie prenotazioni, scrivere o modificare recensioni e lasciare un
feedback sul sito. La possibilità di recensire un evento dipende dalla data e
dalla partecipazione; il backend verifica le condizioni.

### Area amministrativa

| Percorso | Pagina | Funzione |
| --- | --- | --- |
| `/dashboard` | [`Dashboard`](../../src/pages/dashboard/Dashboard.tsx) | Panoramica, azioni rapide e tabelle operative. |
| `/dashboard/catalog` | [`Catalog`](../../src/pages/catalog/Catalog.tsx) | Catalogo, creazione ed eliminazione libri, prestiti attivi. |
| `/dashboard/events` | [`Events`](../../src/pages/events/Events.tsx) | Eventi, creazione ed eliminazione, prenotazioni. |
| `/dashboard/community` | [`Community`](../../src/pages/community/Community.tsx) | Elenco, ricerca e gestione degli utenti non amministratori. |
| `/dashboard/reviews` | [`AdminReviews`](../../src/pages/adminReviews/AdminReviews.tsx) | Approvazione o rifiuto delle recensioni in attesa ed eliminazione di quelle pubblicate. |

[`AdminLayout`](../../src/layouts/adminLayout/AdminLayout.tsx) verifica
l'account con `getMe()` prima di mostrare le pagine riservate. Un utente senza
token viene rimandato al login; un utente non amministratore alla Home. In
caso di errore temporaneo viene mostrata la possibilità di riprovare, anziché
cancellare automaticamente il token. Il controllo dei privilegi è comunque
applicato anche dal backend.

La sidebar evidenzia la pagina attiva con lo stesso stile blu usato per il
focus; l'indicatore di focus da tastiera resta disponibile. Su mobile viene
usata la navigazione inferiore.

La dashboard aggrega conteggi di libri, prestiti, eventi, prenotazioni, utenti
e recensioni, oltre alle tabelle operative. La panoramica usa un `Wrapper`
scorrevole anche su desktop. Se un caricamento fallisce, l'errore è visibile e
si può riprovare; la pubblicazione di un libro o evento aggiorna i dati.

In Community lo stato attivo/inattivo usa una soglia di 30 giorni
dall'ultimo accesso; se manca, viene considerata la data di registrazione.

## 5. Componenti e interventi di riorganizzazione

La revisione recente ha seguito un criterio componente per componente:
separare parti coerenti, conservare i comportamenti esistenti, aggiungere
commenti mirati e rendere espliciti errori e stati di caricamento.

| Area | Organizzazione attuale e interventi principali |
| --- | --- |
| Pubblicazione amministrativa | [`ActionAdmin`](../../src/components/actionAdmin/ActionAdmin.tsx) usa `BookFormFields`, `EventFormFields` e `actionAdminUtils`; gestisce invio, data passata e notifiche. |
| Navigazione inferiore | [`BottomLinks`](../../src/components/bottomLinks/BottomLinks.tsx) usa `bottomLinksUtils` per costruire i link, anche quelli facoltativi, e segnala quello attivo. |
| Schede | [`Card`](../../src/components/card/Card.tsx) è divisa in `CardMedia`, `CardMeta` e `CardActions`; le azioni possono essere disabilitate quando necessario. |
| Ricerca | [`Filter`](../../src/components/filter/Filter.tsx) usa `FilterCategories` per i pulsanti delle categorie. |
| Piè di pagina | [`FooterInfo`](../../src/components/footer/FooterInfo.tsx) raccoglie le informazioni del footer. |
| Accesso e registrazione | [`Form`](../../src/components/form/Form.tsx) usa `RegisterFields` e la validazione condivisa; `InputCustom` collega ogni etichetta al proprio campo con un ID univoco. |
| Navbar | [`NavbarUser`](../../src/components/navbar/NavbarUser.tsx) raccoglie il menu account; il menu gestisce chiusura e cambi di pagina. |
| Modali | [`Modal`](../../src/components/modal/Modal.tsx) usa `AdminLoginForm` per l'accesso amministrativo; `ReviewModal` condivide l'hook di accessibilità. |
| Home | [`HomeConfirmModals`](../../src/pages/home/HomeConfirmModals.tsx) contiene le conferme per eventi e prestiti. |
| Pagine amministrative | Tabelle estratte in `CatalogLoans`, `EventBookings`, `CommunityUsersTable` e `AdminReviewsTable`. |
| Liste scorrevoli | [`Wrapper`](../../src/components/wrapper/Wrapper.tsx) gestisce frecce e indicatori di scorrimento e osserva le dimensioni con `ResizeObserver`. |

In [`interface.ts`](../../src/types/interface.ts) sono raggruppate per
utilizzo le interfacce condivise, comprese quelle dei dati API; in
[`types.ts`](../../src/types/types.ts) sono raggruppati i type. Le API
riesportano i tipi necessari, mantenendo compatibili gli import esistenti.

Il vecchio `frontend/src/data/users.json` risulta eliminato nel worktree:
Community usa gli utenti restituiti dall'API. I JSON di libri ed eventi
rimangono invece necessari al seed iniziale.

## 6. Modali, messaggi e accessibilità

Le modali condivise usano
[`useModalAccessibility`](../../src/components/modal/useModalAccessibility.ts):

- il focus entra nel dialogo e torna all'elemento precedente quando possibile;
- `Tab` e `Shift+Tab` restano nel dialogo ed `Escape` richiama la chiusura;
- lo scroll della pagina è bloccato finché rimane aperta almeno una modale;
- il contenuto della modale può scorrere se supera l'altezza disponibile.

Le conferme per eliminare libri ed eventi usano ora le modali del progetto,
anziché `window.confirm`. Durante la richiesta di eliminazione sono
disabilitate le conferme ripetute e la chiusura della relativa modale.
Anche le altre operazioni importanti mostrano conferme, loader o errori secondo
il contesto.

[`Toast`](../../src/components/toast/Toast.tsx) mostra notifiche
temporanee per successi ed errori: ad esempio prenotazioni, prestiti,
recensioni, pubblicazioni, eliminazioni e registrazione. La durata
predefinita è di quattro secondi; la notifica di registrazione usa sei
secondi. Gli errori di caricamento o validazione possono invece essere
mostrati direttamente nella pagina o nel form.

## 7. Account ed email

### Registrazione e accesso

La registrazione richiede nome, cognome, email, telefono e password. Le regole
di validazione sono presenti sia nel frontend sia negli schemi backend.
La password deve avere da 8 a 128 caratteri e non può essere composta solo da
spazi; il telefono ha vincoli di lunghezza e formato descritti nel README.
L'email può contenere al massimo 254 caratteri. I campi di testo con un
limite mostrano un contatore e segnalano il superamento senza tagliare il testo.

Il backend riceve la richiesta di registrazione e invia un link di conferma.
L'account viene creato alla conferma dell'email; il login aggiorna
`last_login`. L'email di conferma indica una validità del link di due ore.
Il token di accesso ricevuto dal login viene conservato nel `localStorage` del
browser; il client lo aggiunge alle richieste tramite l'header
`Authorization`.

### Recupero password

La pagina di richiesta invia l'email e mostra una risposta che non rivela se
l'account esista. Il link ricevuto porta alla pagina di reset; l'email indica
una validità di 30 minuti. Il backend verifica il token e aggiorna la password.

I form mostrano lo stato di invio, impediscono invii ripetuti e comunicano
eventuali errori. La pagina di verifica distingue un link non valido da un
errore temporaneo, per il quale consente di riprovare.

### Configurazione dell'invio

[`mailer.py`](../../../backend/app/mailer.py) usa l'API Brevo se configurata,
altrimenti SMTP. In sviluppo, senza SMTP, il link viene scritto nei log del
backend; in produzione la mancata configurazione viene segnalata nei log.
I link presenti nei log sono sensibili e non vanno condivisi.
[`backend/.env.example`](../../../backend/.env.example) elenca le variabili
necessarie: i valori reali e le credenziali non vanno inseriti nel repository.

## 8. Regole principali di libri, eventi e recensioni

### Libri e prestiti

- Il catalogo pubblico mostra il numero di copie disponibili.
- Le descrizioni dei libri possono contenere fino a 2.000 caratteri.
- Un prestito parte alla creazione, dura 31 giorni e riduce le copie
  disponibili. Il backend consente un solo prestito attivo per utente.
- L'annullamento di un prestito in corso ripristina la copia. L'utente può
  annullare il proprio prestito; l'amministratore può annullare anche quello
  di altri.
- L'API prevede anche la registrazione della restituzione da parte
  dell'amministratore. Un libro con prestiti collegati non può essere
  eliminato.

### Eventi e prenotazioni

- Sono mostrati gli eventi da oggi in avanti; non si possono creare eventi
  con data passata.
- Le descrizioni degli eventi possono contenere fino a 2.000 caratteri.
- La prenotazione assegna un posto per utente ed evento, se disponibile.
- L'annullamento ripristina i posti e non è consentito per eventi già svolti.
- Un evento con prenotazioni collegate non può essere eliminato.
- Quando si usano le API degli eventi, gli eventi passati **senza**
  prenotazioni vengono rimossi; quelli con prenotazioni sono conservati per
  mantenere la possibilità di recensirli.

### Recensioni

Sono previsti recensioni di libri, recensioni di eventi e feedback sul sito.
Il commento può contenere fino a 1.000 caratteri e mostra un contatore.
Una recensione nuova o modificata torna in attesa; solo quelle approvate sono
pubbliche. Il backend richiede un prestito collegato per recensire un libro e,
per un evento, una prenotazione e una data già trascorsa. Per il feedback sul
sito non è previsto un elemento associato.

Nell'area amministrativa si possono approvare o rifiutare quelle in attesa e
eliminare quelle pubblicate. L'interfaccia distingue queste azioni con le
etichette appropriate.

### Richieste simultanee

Il backend coordina le richieste concorrenti che creano prenotazioni,
prestiti e recensioni, oltre alle relative restituzioni, cancellazioni ed
eliminazioni collegate. Controlli e modifiche rimangono nella stessa
transazione: un secondo tentativo incompatibile riceve una risposta di
conflitto senza consumare un altro posto o un'altra copia.

Su SQLite le operazioni protette acquisiscono il blocco di scrittura prima
dei controlli; su PostgreSQL il codice blocca le righe interessate fino al
commit. I test concorrenti usano SQLite temporaneo; il comportamento su
PostgreSQL va verificato anche in un ambiente di prova dedicato. La modifica
protegge le operazioni effettuate tramite queste API, ma non elimina eventuali
duplicati già presenti nel database.

### Correzione del problema segnalato come CORS

Nel test locale del 28 dicembre la richiesta pubblica delle recensioni
restituiva un **500**: una recensione approvata aveva un autore non più
presente. La risposta di errore non aveva l'header CORS e il browser riportava
quindi un problema CORS. La configurazione autorizzava già
`http://localhost:5173`.

La lettura ora mantiene visibili anche le recensioni già presenti senza
autore, mostrando **«Autore non disponibile»**. Inoltre l'eliminazione di un
utente con recensioni collegate restituisce un conflitto, come già avveniva
per altri dati collegati. Non sono stati eliminati dati per risolvere il
problema. Dopo la modifica, la richiesta pubblica locale verificata è
tornata a rispondere con 200 e con l'header CORS.

## 9. Dati, immagini e API

### Database e inizializzazione

In sviluppo, se `DATABASE_URL` non è impostata, viene usato SQLite locale. In
produzione la configurazione richiede PostgreSQL. Il codice normalizza gli
URL PostgreSQL supportati e usa `pool_pre_ping`.

All'avvio vengono create le tabelle mancanti, controllate alcune colonne
degli utenti, configurato l'eventuale amministratore e inizializzato il
catalogo. [`catalog_seed.py`](../../../backend/app/catalog_seed.py) importa una
sola volta i dati di `books.json` ed `events.json` se il catalogo è nuovo e
vuoto; un indicatore nel database evita importazioni successive. Un catalogo
già popolato viene conservato. Per le modifiche future allo schema non basta
`create_all`: occorre prevedere migrazioni appropriate.

Le immagini iniziali sono servite dal frontend. Le immagini caricate dai form
sono salvate in `backend/uploads/` in sviluppo e nella tabella PostgreSQL
`uploaded_images` in produzione. Sono servite tramite `/uploads/` e limitate a
5 MB e alle estensioni previste dal codice. Il frontend completa gli URL
`/uploads/` con l'indirizzo dell'API. I vecchi file sul disco temporaneo
restano visibili solo finché esistono; quelli persi vanno ricaricati.

### Gruppi di endpoint

La seguente tabella è una mappa, non una specifica completa dei payload.
Per parametri e schemi aggiornati fare riferimento ai router e alla
documentazione generata da FastAPI.

| Prefisso | Operazioni principali | Accesso |
| --- | --- | --- |
| `/auth` | Registrazione, login, verifica email, recupero/reset password e profilo `/me`. | Pubblico per registrazione/login/recupero; autenticato per `/me`. |
| `/users` | Elenco ed eliminazione utenti (amministratore); eliminazione del proprio account `/users/me` (utente autenticato, bloccata da prestiti non restituiti). | Amministratore per elenco ed eliminazione; autenticato per `/users/me`. |
| `/books` | Consultazione, creazione ed eliminazione libri. | Lettura pubblica; modifiche amministratore. |
| `/events` | Consultazione e gestione eventi; prenotazione, elenchi, conteggio e annullamento. | Lettura eventi pubblica; prenotazione e annullamento autenticati; gestione ed elenchi amministrativi riservati. |
| `/loans` | Creazione, elenchi, restituzione, annullamento prestiti e conferma di ricezione. `GET /loans/to-return` elenca i libri da restituire (annullati dall'utente o scaduti e non ancora ricevuti); `POST /loans/{id}/receive` (amministratore) conferma la ricezione e ripristina la copia. | Utente autenticato per i propri prestiti; elenco generale, libri da restituire, restituzione e conferma ricezione amministratore. |
| `/reviews` | Recensioni pubbliche e personali, invio, modifica, approvazione ed eliminazione. | Lettura pubblica per `/public`; azioni personali autenticate; approvazione, rifiuto ed elenchi amministrativi riservati. |
| `/health` | Controllo di risposta del servizio. | Pubblico; non verifica il database. |

Il client [`api.ts`](../../src/services/api.ts) è diviso per dominio.
Gestisce token, `FormData`, immagini, risposte JSON, cancellazioni `204` e
`ApiError`. Le risposte non valide e gli errori di rete non vengono trattati
come dati validi.

## 10. Traduzioni e responsive

L'interfaccia usa italiano e inglese. I file `locales/it.json` ed `en.json`
sono collocati vicino alle pagine e ai componenti; i namespace sono registrati
in [`i18n/index.ts`](../../src/i18n/index.ts). La lingua scelta viene
salvata nel browser. Dati e messaggi restituiti dal backend non sono tradotti
automaticamente.

Il layout si adatta a mobile e desktop: tra gli elementi principali ci sono
la navigazione inferiore mobile, la sidebar desktop, le liste orizzontali
scorrevoli, le tabelle adattabili e i font fluidi. I dettagli degli stili
rimangono nei CSS dei rispettivi componenti.

## 11. Avvio, configurazione e deploy

Per i requisiti aggiornati e i dettagli completi seguire il
[README principale](../../../README.md). In sintesi, su Windows:

```powershell
# Terminale backend, dalla cartella backend
python -m venv .venv
.\.venv\Scripts\pip install -r requirements.txt
# Copiare .env.example in .env e configurare le variabili necessarie
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload
```

```powershell
# Secondo terminale, dalla cartella frontend
npm install
npm run dev
```

Il frontend di sviluppo usa la porta `5173`; il backend locale è normalmente
su `8000`. `VITE_API_URL` permette di indicare un backend diverso.
`APP_ENV`, `DATABASE_URL`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `SECRET_KEY`,
`FRONTEND_URL` e le variabili Brevo/SMTP configurano il backend. Non riportare
nel codice o nella documentazione valori reali di credenziali e token.

Il README descrive il deploy previsto con frontend su Vercel, backend su
Render e PostgreSQL su Neon. Il rewrite in
[`vercel.json`](../../vercel.json) rimanda le rotte frontend a
`index.html`. Lo stato effettivo dei servizi remoti non è stato verificato.

### Come collaborano i servizi esterni

I servizi hanno ruoli diversi e non accedono tutti agli stessi dati:

```text
Browser ──> Vercel: scarica il frontend
Browser ──> Render: chiama le API
Render  ──> Neon: legge e scrive i dati PostgreSQL
Render  ──> Brevo: chiede l'invio delle email
Email   ──> Browser: il link apre una pagina del frontend
```

Il browser non si collega direttamente a Neon o Brevo: è il backend a usare
la connessione al database e, quando configurata, l'API di invio email. Il
percorso è quello previsto dal codice e dal README, non una conferma che i
servizi siano attualmente attivi o configurati in un particolare account.

### Neon: database PostgreSQL

Neon ospita il database PostgreSQL previsto per la versione online. Qui il
backend conserva, tra gli altri dati, account, libri, prestiti, eventi,
prenotazioni, recensioni e le nuove immagini caricate in produzione.

Per collegare un database Neon al backend:

1. Preparare un database PostgreSQL nel proprio progetto Neon e ottenere
   dalla relativa pagina di connessione la stringa completa, compresi i
   parametri SSL indicati dal servizio.
2. Nelle variabili d'ambiente del backend su Render impostare
   `APP_ENV=production` e inserire la stringa in `DATABASE_URL`. Non
   pubblicare la stringa: contiene dati di accesso.
3. Riavviare o ridistribuire il backend secondo il flusso di Render e
   controllare i log di avvio, senza condividere eventuali segreti.
4. Verificare anche una funzionalità che legga dati dal database: la risposta
   di `/health`, da sola, non dimostra che le query funzionino.

[`database.py`](../../../backend/app/database.py) accetta URL `postgres://` e
`postgresql://`, li adatta al driver `psycopg` e conserva i parametri della
connessione. In produzione rifiuta una configurazione mancante o diversa da
PostgreSQL. All'avvio il backend crea le tabelle mancanti ed esegue il seed
seguendo le condizioni descritte nella sezione 9.

SQLite locale e Neon sono database separati: per esempio, un account creato in
locale non compare automaticamente online. Se si cambia `DATABASE_URL`, il
backend punta a un altro database: verificare con attenzione l'ambiente
selezionato prima di effettuare operazioni sui dati. Backup, ripristino e
migrazioni non sono gestiti automaticamente dall'applicazione.

### Brevo: email di registrazione e recupero password

Brevo è il servizio previsto per inviare le email transazionali. Il backend
lo usa per il link di conferma della registrazione e per quello di recupero
della password; non serve a memorizzare gli account. L'integrazione è in
[`mailer.py`](../../../backend/app/mailer.py).

Per configurare l'invio tramite Brevo:

1. Preparare un account Brevo, abilitare l'invio transazionale e configurare
   un mittente utilizzabile secondo le indicazioni del servizio.
2. Creare una chiave API Brevo e impostarla come `BREVO_API_KEY` nelle
   variabili d'ambiente del backend su Render. La chiave è un segreto e non
   va inserita nel frontend, nei commit o negli screenshot condivisi.
3. Impostare `SMTP_FROM` con l'indirizzo del mittente configurato su Brevo:
   questa variabile viene usata **anche con l'API Brevo**. Se manca, il codice
   usa un indirizzo predefinito, che non è detto sia autorizzato nel proprio
   account.
4. Impostare `FRONTEND_URL` con l'origine del frontend da usare nei link:
   il backend aggiunge `/verify-email` o `/reset-password` e il token.
5. Riavviare o ridistribuire il backend, poi verificare con una casella di
   prova controllata sia la ricezione sia l'apertura dei due tipi di link.

Quando `BREVO_API_KEY` è presente, il backend invia una richiesta HTTPS
all'API transazionale di Brevo sulla porta 443. Questa strada è indicata nei
commenti del progetto per Render gratuito, dove le porte SMTP in uscita sono
bloccate. Se la chiave è configurata, il codice non ripiega su SMTP in caso
di errore della richiesta a Brevo.

Se la chiave non è configurata, il backend prova invece il server indicato da
`SMTP_HOST`, con `SMTP_PORT`, `SMTP_USER` e `SMTP_PASSWORD` secondo necessità.
In sviluppo, senza `SMTP_HOST`, stampa il link nei log invece di inviare
l'email. In produzione, se non sono configurati né Brevo né SMTP, registra un
errore ma non invia il messaggio.

L'invio è avviato come operazione in background dopo la risposta dell'API:
il messaggio mostrato all'utente non garantisce quindi l'effettiva consegna.
In caso di mancata ricezione, controllare configurazione, mittente, log del
backend e stato dell'invio su Brevo; controllare anche la cartella spam.
I link e i token nei log sono sensibili e non vanno condivisi.

### Render: esecuzione del backend

Render ospita il servizio Python/FastAPI descritto nel README. Il repository
completo deve essere disponibile al backend: il seed legge infatti anche i
JSON presenti nella cartella frontend. La configurazione documentata lascia
vuota la **Root Directory** e usa:

| Impostazione Render | Valore documentato |
| --- | --- |
| Build Command | `pip install -r backend/requirements.txt` |
| Start Command | `uvicorn app.main:app --app-dir backend --host 0.0.0.0 --port $PORT` |
| `PYTHON_VERSION` | `3.13.5` |
| `APP_ENV` | `production` |

Oltre a `DATABASE_URL`, servono le credenziali amministrative e una
`SECRET_KEY` stabile; per l'email occorrono le impostazioni descritte sopra.
La chiave firma i token: cambiarla rende non più verificabili quelli firmati
con la chiave precedente. I valori riservati vanno nelle impostazioni
dell'ambiente Render, non nei file pubblicati.

I log aiutano a individuare problemi di avvio, database o invio email. In
produzione le nuove immagini vengono salvate nel database Neon; prima del
deploy è opportuno eseguire un backup. La tabella viene creata all'avvio se
l'utente del database ha i permessi necessari.

### Vercel: pubblicazione del frontend

Vercel pubblica l'interfaccia React compilata. La variabile
`VITE_API_URL`, configurata nell'ambiente del progetto Vercel, indica
l'indirizzo pubblico del backend Render; il valore entra nel frontend
compilato ed è pubblico, quindi non deve contenere segreti.

Dopo una modifica a `VITE_API_URL` occorre generare un nuovo deploy del
frontend. Se cambia il dominio del frontend, occorre aggiungere la nuova
origine alla lista CORS in [`main.py`](../../../backend/app/main.py) e ridistribuire
il backend; inoltre va aggiornato `FRONTEND_URL` sul backend perché i link
delle email puntino al frontend corretto. Il rewrite di Vercel permette di
aprire direttamente le rotte React anche dopo un refresh.

### Limiti da ricordare

- I database locale e remoto sono indipendenti e non si sincronizzano.
- Le immagini salvate su Neon occupano spazio nel database. I vecchi file
  lasciati sul disco temporaneo di Render non sono persistenti.
- Il piano gratuito del backend può sospendere il servizio dopo inattività;
  la prima risposta successiva può essere lenta.
- La lista CORS contiene origini esplicite: va aggiornata se cambia
  l'indirizzo del frontend. Un messaggio CORS nel browser può anche essere
  l'effetto di un errore 500 del backend: controllare status e log.
- I file di esempio e la creazione delle tabelle all'avvio non sostituiscono
  un sistema di migrazioni o backup.

## 12. Verifiche svolte e verifiche future

Comandi disponibili:

```powershell
# Dalla cartella frontend
npm run typecheck
npm run build
npm run lint
```

```powershell
# Dalla cartella backend
.\.venv\Scripts\python.exe -m unittest discover -s tests
```

I test backend presenti coprono, tra l'altro, annullamenti, immagini e seed,
configurazione database, verifica email, ultimo accesso, recupero password,
validazione registrazione, recensioni ed eliminazione utenti.

Durante gli interventi recenti sono stati eseguiti più volte typecheck e build
frontend, oltre a verifiche mirate di rendering e nel browser. Per le ultime
conferme di eliminazione sono stati provati annullamento, successo, errore e
protezione dagli invii duplicati con risposte API simulate. Per il problema
delle recensioni sono passati i 13 test mirati di recensioni ed eliminazione
utenti; è stata verificata anche la risposta pubblica del backend locale.
Questi risultati si riferiscono alle rispettive modifiche, non a una
certificazione completa dell'applicazione.

La configurazione ESLint attuale seleziona file `.js` e `.jsx`, non i file
`.ts` e `.tsx`: un lint riuscito non equivale quindi a una verifica ESLint
del frontend TypeScript. Nel repository non risulta configurato un runner di
test frontend dedicato; alcune verifiche recenti sono state eseguite tramite
rendering server o browser.

### Spunti per la documentazione definitiva

1. Verificare nuovamente tutti i flussi con un ambiente di test dedicato,
   inclusi browser e dispositivi mobili.
2. Descrivere formalmente endpoint, payload, errori e autorizzazioni.
3. Documentare schema dati, migrazioni, backup e ripristino.
4. Documentare configurazione dei servizi email e dello storage persistente
   senza includere segreti.
5. Aggiornare schermate, istruzioni e limiti in base alla versione
   effettivamente pubblicata.
