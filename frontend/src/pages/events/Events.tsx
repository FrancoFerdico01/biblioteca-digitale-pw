import Card from "../../components/card/Card";
import Filter from "../../components/filter/Filter";
import Wrapper from "../../components/wrapper/Wrapper";
import { ApiError, cancelEventBooking, getActiveBookings, getImageUrl, deleteEvent, getEvents, type EventBookingItem, type EventItem } from "../../services/api";
import Toast from "../../components/toast/Toast";
import Modal from "../../components/modal/Modal";
import InfoTable from "../../components/infoTable/InfoTable";
import type { FilterCategory } from "../../types/types";
import { useCallback, useEffect, useState } from "react";
import "./events.css";
import { MdCalendarMonth } from "react-icons/md";
import ActionAdmin from "../../components/actionAdmin/ActionAdmin";
import { FaCirclePlus, FaTrashCan } from "react-icons/fa6";
import { useTranslation } from "react-i18next";
import { getErrorMessage } from "../../i18n/errorMessage";
import Loader from "../../components/loader/Loader";

const formatDate = (value: string, locale: string) =>
  new Date(value.length === 10 ? `${value}T00:00:00` : value).toLocaleDateString(locale);

const Events = () => {
  const { t, i18n } = useTranslation("events");
  const dateLocale = i18n.resolvedLanguage === "en" ? "en-GB" : "it-IT";
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [category, setCategory] = useState<FilterCategory>("all");
  const [bookings, setBookings] = useState<EventBookingItem[]>([]);
  const [bookingTarget, setBookingTarget] = useState<EventBookingItem | null>(null);
  const [cancellingBooking, setCancellingBooking] = useState(false);

  const loadEvents = useCallback(() => {
    getEvents()
      .then(setEvents)
      .catch((err: Error) => setError(err))
      .finally(() => setLoaded(true));
  }, []);

  const loadBookings = useCallback(() => {
    // GET /events/bookings richiede un admin lato backend.
    getActiveBookings()
      .then(setBookings)
      .catch(() => setBookings([]));
  }, []);

  useEffect(() => {
    loadEvents();
    loadBookings();
  }, [loadEvents, loadBookings]);

  const [toast, setToast] = useState<
    | { id: number; type: "success"; key: "deleteSuccess" | "bookingCancelSuccess" }
    | { id: number; type: "error"; error: ApiError }
    | { id: number; type: "error"; key: "unexpectedError" }
    | null
  >(null);
  const closeToast = useCallback(() => setToast(null), []);

  const confirmCancelBooking = async () => {
    if (!bookingTarget) return;
    setCancellingBooking(true);
    try {
      await cancelEventBooking(bookingTarget.id);
      loadBookings();
      // Annullando la prenotazione i posti tornano disponibili
      loadEvents();
      setToast({ id: Date.now(), type: "success", key: "bookingCancelSuccess" });
    } catch (err) {
      setToast(err instanceof ApiError
        ? { id: Date.now(), type: "error", error: err }
        : { id: Date.now(), type: "error", key: "unexpectedError" });
    } finally {
      setCancellingBooking(false);
      setBookingTarget(null);
    }
  };

  const handleDelete = async (event: EventItem) => {
    if (!window.confirm(t("deleteConfirm", { title: event.title }))) return;
    try {
      await deleteEvent(event.id);
      loadEvents();
      setToast({ id: Date.now(), type: "success", key: "deleteSuccess" });
    } catch (err) {
      setToast(err instanceof ApiError
        ? { id: Date.now(), type: "error", error: err }
        : { id: Date.now(), type: "error", key: "unexpectedError" });
    }
  };

  const matchesTerm = (term: string, ...fields: string[]) =>
    term === "" || fields.some((field) => field.toLowerCase().includes(term));

  const term = searchTerm.trim().toLowerCase();

  const visibleEvents =
    category !== "books"
      ? events.filter((event) =>
          matchesTerm(term, event.title, event.description ?? "", event.location),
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
      <p className="events-description">
        {t("description")}
      </p>
      {error && <p className="events-description">{t("loadError", { error: getErrorMessage(error) })}</p>}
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
                onDelete={() => handleDelete(event)}
              />
            )}
          />
        )}
      </div>
      <div className="events-bookings">
        <h2 className="events-title">{t("bookingsTitle")}</h2>
        <p className="events-description">{t("bookingsDescription")}</p>
        {bookings.length === 0 ? (
          <p className="events-description">{t("noBookings")}</p>
        ) : (
          <InfoTable
            caption={t("bookingsTitle")}
            headers={[t("eventColumn"), t("userColumn"), t("eventDate"), t("seats"), t("bookedOn"), t("actions")]}
            rows={bookings.map((booking) => {
              const name = `${booking.user.first_name} ${booking.user.last_name}`;
              return [
                booking.event.title,
                name,
                formatDate(booking.event.event_date, dateLocale),
                booking.seats,
                new Date(booking.created_at).toLocaleDateString(dateLocale),
                <button
                  type="button"
                  className="events-booking-cancel"
                  aria-label={t("cancelBookingAction", { title: booking.event.title })}
                  title={t("cancelBookingAction", { title: booking.event.title })}
                  onClick={() => setBookingTarget(booking)}
                >
                  <FaTrashCan aria-hidden="true" />
                </button>,
              ];
            })}
          />
        )}
      </div>
      <div className="events-new">
       <h1 className="events-title">
        <span className="events-icon">
          <FaCirclePlus />
        </span>
        {t("addEvent")}
      </h1>
        <p className="events-description">{t("addDescription")}</p>
        <ActionAdmin
          kind="event"
          title={t("publishTitle")}
          subtitle={t("publishDescription")}
          onPublished={loadEvents}
        />
      </div>
      {bookingTarget && (
        <Modal
          onClose={() => !cancellingBooking && setBookingTarget(null)}
          title={t("cancelBookingTitle")}
          paragraph={t("cancelBookingQuestion", { title: bookingTarget.event.title, name: `${bookingTarget.user.first_name} ${bookingTarget.user.last_name}` })}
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
