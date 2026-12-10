import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { FaBookOpen, FaCalendarDays, FaXmark } from "react-icons/fa6";
import { useTranslation } from "react-i18next";
import InfoTable from "../../components/infoTable/InfoTable";
import Loader from "../../components/loader/Loader";
import Modal from "../../components/modal/Modal";
import Toast from "../../components/toast/Toast";
import { getErrorMessage } from "../../i18n/errorMessage";
import {
  cancelEventBooking,
  cancelLoan,
  getMyEventBookings,
  getMyLoans,
  getToken,
  type EventBookingItem,
  type MyLoanItem,
} from "../../services/api";
import "./activities.css";

const formatDate = (value: string, locale: string) =>
  new Date(value.length === 10 ? `${value}T00:00:00` : value).toLocaleDateString(locale);

type CancelTarget = { kind: "loan" | "booking"; id: number; title: string };

const Activities = () => {
  const { t, i18n } = useTranslation("activities");
  const dateLocale = i18n.resolvedLanguage === "en" ? "en-GB" : "it-IT";
  const isLoggedIn = getToken() !== null;
  const [bookings, setBookings] = useState<EventBookingItem[]>([]);
  const [loans, setLoans] = useState<MyLoanItem[]>([]);
  const [loading, setLoading] = useState(isLoggedIn);
  const [error, setError] = useState<Error | null>(null);
  const [cancelTarget, setCancelTarget] = useState<CancelTarget | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [toast, setToast] = useState<{ id: number; type: "success" | "error"; text: string } | null>(null);
  const closeToast = useCallback(() => setToast(null), []);

  useEffect(() => {
    if (!isLoggedIn) return;
    Promise.all([getMyEventBookings(), getMyLoans()])
      .then(([bookingsData, loansData]) => {
        setBookings(bookingsData);
        setLoans(loansData.filter((loan) => loan.returned_at === null));
      })
      .catch((err: Error) => setError(err))
      .finally(() => setLoading(false));
  }, [isLoggedIn]);

  const confirmCancel = async () => {
    if (!cancelTarget) return;
    const { kind, id } = cancelTarget;
    setCancelling(true);
    try {
      if (kind === "loan") {
        await cancelLoan(id);
        setLoans((current) => current.filter((loan) => loan.id !== id));
      } else {
        await cancelEventBooking(id);
        setBookings((current) => current.filter((booking) => booking.id !== id));
      }
      setToast({ id: Date.now(), type: "success", text: t("cancelSuccess") });
    } catch (err) {
      setToast({ id: Date.now(), type: "error", text: getErrorMessage(err as Error) });
    } finally {
      setCancelling(false);
      setCancelTarget(null);
    }
  };

  const cancelButton = (kind: CancelTarget["kind"], id: number, title: string) => (
    <button
      type="button"
      className="activities-cancel-button"
      aria-label={t("cancelAction", { title })}
      title={t("cancelAction", { title })}
      onClick={() => setCancelTarget({ kind, id, title })}
    >
      <FaXmark aria-hidden="true" />
    </button>
  );

  if (!isLoggedIn) {
    return (
      <div className="activities">
        <h1 className="activities-title">
          <span className="activities-icon"><FaBookOpen /></span>
          {t("title")}
        </h1>
        <div className="activities-guest">
          <p>{t("guestMessage")}</p>
          <Link to="/login" className="activities-login-button">
            {t("loginButton")}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="activities">
      <h1 className="activities-title">
        <span className="activities-icon"><FaBookOpen /></span>
        {t("title")}
      </h1>
      <p className="activities-description">{t("description")}</p>
      {loading && <Loader label={t("loading")} />}
      {error && <p>{t("loadError", { error: getErrorMessage(error) })}</p>}
      {!loading && !error && (
        <>
          <section className="activities-section">
            <h2 className="activities-section-title">
              <FaCalendarDays aria-hidden="true" />
              {t("eventBookingsTitle")}
            </h2>
            {bookings.length === 0 ? (
              <p>{t("noBookings")}</p>
            ) : (
              <InfoTable
                caption={t("eventBookingsCaption", { number: bookings.length })}
                headers={[t("id"), t("event"), t("eventDate"), t("seats"), t("bookedOn"), t("actions")]}
                rows={bookings.map((booking, index) => [
                  index + 1,
                  booking.event.title,
                  formatDate(booking.event.event_date, dateLocale),
                  booking.seats,
                  formatDate(booking.created_at, dateLocale),
                  cancelButton("booking", booking.id, booking.event.title),
                ])}
              />
            )}
          </section>

          <section className="activities-section">
            <h2 className="activities-section-title">
              <FaBookOpen aria-hidden="true" />
              {t("loansTitle")}
            </h2>
            {loans.length === 0 ? (
              <p>{t("noLoans")}</p>
            ) : (
              <InfoTable
                caption={t("loansCaption", { number: loans.length })}
                headers={[t("id"), t("book"), t("author"), t("startDate"), t("dueDate"), t("actions")]}
                rows={loans.map((loan, index) => [
                  index + 1,
                  loan.book.title,
                  loan.book.author,
                  formatDate(loan.start_date, dateLocale),
                  formatDate(loan.due_date, dateLocale),
                  cancelButton("loan", loan.id, loan.book.title),
                ])}
              />
            )}
          </section>
        </>
      )}
      {cancelTarget && (
        <Modal
          onClose={() => !cancelling && setCancelTarget(null)}
          title={t("cancelTitle")}
          paragraph={t(cancelTarget.kind === "loan" ? "cancelLoanQuestion" : "cancelBookingQuestion", { title: cancelTarget.title })}
          onConfirm={confirmCancel}
          confirmLabel={t("confirmCancel")}
          confirmDisabled={cancelling}
        />
      )}
      {toast && (
        <Toast
          key={toast.id}
          message={toast.text}
          type={toast.type}
          onClose={closeToast}
        />
      )}
    </div>
  );
};

export default Activities;
