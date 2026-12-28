// I name dei campi sono univoci nella pagina, quindi servono per la mappatura verso il backend
export const EVENT_FIELDS: [string, string][] = [
  ["evento_titolo", "title"],
  ["evento_descrizione", "description"],
  ["evento_ora", "event_time"],
  ["evento_luogo", "location"],
  ["evento_partecipanti", "total_seats"],
  ["evento_data", "event_date"],
  ["immagine_evento", "image"],
];

export const BOOK_FIELDS: [string, string][] = [
  ["libro_titolo", "title"],
  ["libro_descrizione", "description"],
  ["libro_autore", "author"],
  ["libro_genere", "genre"],
  ["libro_copie", "total_copies"],
  ["libro_ritiro", "pickup_location"],
  ["immagine_libro", "image"],
];

// Formato YYYY-MM-DD, come il value di un input type="date"
export const todayISO = () => {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
};
