import { useCallback, useEffect, useRef, useState } from "react";
import Card from "../../components/card/Card";
import Filter from "../../components/filter/Filter";
import Wrapper from "../../components/wrapper/Wrapper";
import Loader from "../../components/loader/Loader";
import ActionAdmin from "../../components/actionAdmin/ActionAdmin";
import Toast from "../../components/toast/Toast";
import Modal from "../../components/modal/Modal";
import EventBookings from "./EventBookings";
import {
  ApiError,
  cancelEventBooking,
  getActiveBookings,
  getImageUrl,
  deleteEvent,
  getEvents,
  type EventBookingItem,
  type EventItem,
} from "../../services/api";
import type { EventsToastState, FilterCategory } from "../../types/types";
import { MdCalendarMonth } from "react-icons/md";
import { FaCirclePlus } from "react-icons/fa6";
import { useTranslation } from "react-i18next";
import { getErrorMessage } from "../../i18n/errorMessage";
import "./events.css";

const Events = () => {
  const { t } = useTranslation("events");
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [category, setCategory] = useState<FilterCategory>("all");
  const [bookings, setBookings] = useState<EventBookingItem[]>([]);
  const [bookingsLoaded, setBookingsLoaded] = useState(false);
  const [bookingsError, setBookingsError] = useState<Error | null>(null);
  const [bookingTarget, setBookingTarget] = useState<EventBookingItem | null>(
    null,
  );
  const [cancellingBooking, setCancellingBooking] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<EventItem | null>(null);
  const [deleting, setDeleting] = useState(false);
  const mounted = useRef(false);
  const eventsRequest = useRef(0);
  const bookingsRequest = useRef(0);
  const cancellingRef = useRef(false);
  const deletingRef = useRef(false);

  const loadEvents = useCallback(() => {
    if (!mounted.current) return;
    const request = ++eventsRequest.current;
    setError(null);
    getEvents()
      .then((result) => {
        if (mounted.current && request === eventsRequest.current) setEvents(result);
      })
      .catch((err: unknown) => {
        if (mounted.current && request === eventsRequest.current) {
          setError(err instanceof Error ? err : new Error(String(err)));
        }
      })
      .finally(() => {
        if (mounted.current && request === eventsRequest.current) setLoaded(true);
      });
  }, []);

  const loadBookings = useCallback(() => {
    if (!mounted.current) return;
    const request = ++bookingsRequest.current;
    setBookingsError(null);
    getActiveBookings()
      .then((result) => {
        if (mounted.current && request === bookingsRequest.current) setBookings(result);
      })
      .catch((err: unknown) => {
        if (mounted.current && request === bookingsRequest.current) {
          setBookingsError(err instanceof Error ? err : new Error(String(err)));
        }
      })
      .finally(() => {
        if (mounted.current && request === bookingsRequest.current) setBookingsLoaded(true);
      });
  }, []);

  useEffect(() => {
    mounted.current = true;
    loadEvents();
    loadBookings();
    return () => {
      mounted.current = false;
      // Ignora le risposte delle richieste precedenti o della pagina smontata.
      eventsRequest.current++;
      bookingsRequest.current++;
    };
  }, [loadEvents, loadBookings]);

  const [toast, setToast] = useState<EventsToastState | null>(null);
  const closeToast = useCallback(() => setToast(null), []);

  const confirmCancelBooking = async () => {
    if (!bookingTarget || cancellingRef.current) return;
    cancellingRef.current = true;
    setCancellingBooking(true);
    try {
      await cancelEventBooking(bookingTarget.id);
      if (!mounted.current) return;
      setBookings((current) => current.filter((booking) => booking.id !== bookingTarget.id));
      loadBookings();
      // Annullando la prenotazione i posti tornano disponibili
      loadEvents();
      setToast({
        id: Date.now(),
        type: "success",
        key: "bookingCancelSuccess",
      });
    } catch (err) {
      if (!mounted.current) return;
      setToast(
        err instanceof ApiError
          ? { id: Date.now(), type: "error", error: err }
          : { id: Date.now(), type: "error", key: "unexpectedError" },
      );
    } finally {
      cancellingRef.current = false;
      if (mounted.current) {
        setCancellingBooking(false);
        setBookingTarget(null);
      }
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget || deletingRef.current) return;
    const event = deleteTarget;
    deletingRef.current = true;
    setDeleting(true);
    try {
      await deleteEvent(event.id);
      if (!mounted.current) return;
      setEvents((current) => current.filter((item) => item.id !== event.id));
      loadEvents();
      setToast({ id: Date.now(), type: "success", key: "deleteSuccess" });
    } catch (err) {
      if (!mounted.current) return;
      setToast(
        err instanceof ApiError
          ? { id: Date.now(), type: "error", error: err }
          : { id: Date.now(), type: "error", key: "unexpectedError" },
      );
    } finally {
      deletingRef.current = false;
      if (mounted.current) {
        setDeleting(false);
        setDeleteTarget(null);
      }
    }
  };

  const matchesTerm = (term: string, ...fields: string[]) =>
    term === "" || fields.some((field) => field.toLowerCase().includes(term));

  const term = searchTerm.trim().toLowerCase();

  const visibleEvents =
    category !== "books"
      ? events.filter((event) =>
          matchesTerm(
            term,
            event.title,
            event.description ?? "",
            event.location,
          ),
        )
      : [];
  return (
    <div className="events">
      <h1 className="events-title">
        <span className="events-icon">
          <MdCalendarMonth />
        </span>
        {t("title")}
      </h1>
      <p className="events-description">{t("description")}</p>
      {error && (
        <p className="events-description" role="alert">
          {t("loadError", { error: getErrorMessage(error) })}
        </p>
      )}
      <div className="events-list">
        <Filter
          category={category}
          onCategoryChange={setCategory}
          onSearch={setSearchTerm}
        />
        {!loaded && !error && <Loader />}
        {visibleEvents.length > 0 && (
          <Wrapper
            title={t("availableEvents")}
            items={visibleEvents}
            renderItem={(event) => (
              <Card
                key={event.id}
                image={getImageUrl(event.image_url)}
                duration={event.event_time}
                title={event.title}
                description={event.description ?? undefined}
                available_places={event.available_seats}
                location={event.location}
                date={event.event_date}
                onDelete={() => setDeleteTarget(event)}
              />
            )}
          />
        )}
      </div>
      <div className="events-bookings">
        <h2 className="events-title">{t("bookingsTitle")}</h2>
        <p className="events-description">{t("bookingsDescription")}</p>
        {!bookingsLoaded && !bookingsError && <Loader />}
        {bookingsError && (
          <p className="events-description" role="alert">
            {t("bookingsLoadError", { error: getErrorMessage(bookingsError) })}
          </p>
        )}
        {bookingsLoaded && !bookingsError && (
          <EventBookings bookings={bookings} onCancel={setBookingTarget} />
        )}
      </div>
      <div className="events-new">
        <h2 className="events-title">
          <span className="events-icon">
            <FaCirclePlus />
          </span>
          {t("addEvent")}
        </h2>
        <p className="events-description">{t("addDescription")}</p>
        <ActionAdmin
          kind="event"
          title={t("publishTitle")}
          subtitle={t("publishDescription")}
          onPublished={loadEvents}
        />
      </div>
      {deleteTarget && (
        <Modal
          onClose={() => {
            if (!deletingRef.current) setDeleteTarget(null);
          }}
          title={t("deleteTitle")}
          paragraph={t("deleteConfirm", { title: deleteTarget.title })}
          onConfirm={confirmDelete}
          confirmLabel={t("deleteAction")}
          confirmDisabled={deleting}
        />
      )}
      {bookingTarget && (
        <Modal
          onClose={() => !cancellingBooking && setBookingTarget(null)}
          title={t("cancelBookingTitle")}
          paragraph={t("cancelBookingQuestion", {
            title: bookingTarget.event.title,
            name: `${bookingTarget.user.first_name} ${bookingTarget.user.last_name}`,
          })}
          onConfirm={confirmCancelBooking}
          confirmLabel={t("confirmCancelBooking")}
          confirmDisabled={cancellingBooking}
        />
      )}
      {toast && (
        <Toast
          key={toast.id}
          message={"key" in toast ? t(toast.key) : getErrorMessage(toast.error)}
          type={toast.type}
          onClose={closeToast}
        />
      )}
    </div>
  );
};

export default Events;
