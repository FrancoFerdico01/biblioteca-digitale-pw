import { useCallback, useState, type FormEvent } from "react";
import EventFormFields from "./EventFormFields";
import BookFormFields from "./BookFormFields";
import CustomButton from "../customButton/CustomButton";
import Toast from "../toast/Toast";
import { ApiError, createBook, createEvent } from "../../services/api";
import { FaCalendarAlt } from "react-icons/fa";
import { PiBookOpenText } from "react-icons/pi";
import { useTranslation } from "react-i18next";
import { getErrorMessage } from "../../i18n/errorMessage";
import { BOOK_FIELDS, EVENT_FIELDS, todayISO } from "./actionAdminUtils";
import "./actionAdmin.css";

const ActionAdmin = ({
  kind,
  title,
  subtitle,
  onPublished,
}: {
  kind: "event" | "book";
  title: string;
  subtitle: string;
  onPublished?: () => void;
}) => {
  const { t } = useTranslation("actionAdmin");
  const isEvent = kind === "event";
  // Il toast può mostrare un messaggio tradotto oppure un errore della API
  const [toast, setToast] = useState<
    | { id: number; type: "success"; key: "eventSuccess" | "bookSuccess" }
    | { id: number; type: "error"; error: ApiError }
    | {
        id: number;
        type: "error";
        key: "unexpectedError" | "eventPastDate" | "eventSeatsInvalid" | "bookCopiesInvalid";
      }
    | null
  >(null);
  const [sending, setSending] = useState(false);
  const closeToast = useCallback(() => setToast(null), []);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    // Evita che due invii rapidi partano prima che la richiesta precedente finisca
    if (sending) return;
    // e.currentTarget non è più disponibile dopo un await, quindi lo salvo subito
    const form = e.currentTarget;
    const source = new FormData(form);

    // Confronto testuale: funziona perché le date YYYY-MM-DD si ordinano come stringhe
    if (isEvent && String(source.get("evento_data") ?? "") < todayISO()) {
      setToast({ id: Date.now(), type: "error", key: "eventPastDate" });
      return;
    }

    if (isEvent) {
      const seats = Number(source.get("evento_partecipanti"));
      if (!Number.isInteger(seats) || seats < 1 || seats > 100) {
        setToast({ id: Date.now(), type: "error", key: "eventSeatsInvalid" });
        return;
      }
    } else {
      const copies = Number(source.get("libro_copie"));
      if (!Number.isInteger(copies) || copies < 1 || copies > 30) {
        setToast({ id: Date.now(), type: "error", key: "bookCopiesInvalid" });
        return;
      }
    }

    // Il payload usa i name attesi dal backend, diversi da quelli del form
    const payload = new FormData();
    for (const [from, to] of isEvent ? EVENT_FIELDS : BOOK_FIELDS) {
      const value = source.get(from);
      if (value !== null) payload.append(to, value);
    }

    setSending(true);
    setToast(null);
    try {
      if (isEvent) await createEvent(payload);
      else await createBook(payload);
      form.reset();
      onPublished?.();
      setToast({
        id: Date.now(),
        type: "success",
        key: isEvent ? "eventSuccess" : "bookSuccess",
      });
    } catch (err) {
      setToast(
        err instanceof ApiError
          ? { id: Date.now(), type: "error", error: err }
          : { id: Date.now(), type: "error", key: "unexpectedError" },
      );
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="actionAdmin">
      <div className="actionAdmin-header">
        <h2>{title}</h2>
        <p>{subtitle}</p>
      </div>
      <form className="actionAdmin-form" onSubmit={handleSubmit}>
        {isEvent ? <EventFormFields /> : <BookFormFields />}
        <CustomButton disabled={sending}>
          {t(isEvent ? "publishEvent" : "publishBook")}
        </CustomButton>
      </form>
      {toast && (
        <Toast
          key={toast.id}
          message={"key" in toast ? t(toast.key) : getErrorMessage(toast.error)}
          type={toast.type}
          icon={isEvent ? <FaCalendarAlt /> : <PiBookOpenText />}
          onClose={closeToast}
        />
      )}
    </div>
  );
};

export default ActionAdmin;
