import { useCallback, useEffect, useState } from "react";
import InfoTable from "../../components/infoTable/InfoTable";
import Loader from "../../components/loader/Loader";
import Modal from "../../components/modal/Modal";
import ReviewModal from "../../components/reviewModal/ReviewModal";
import Toast from "../../components/toast/Toast";
import CustomButton from "../../components/customButton/CustomButton";
import {
  cancelEventBooking,
  cancelLoan,
  createReview,
  getMyEventBookings,
  getMyLoans,
  getMyReviews,
  getToken,
  updateReview,
  type EventBookingItem,
  type MyLoanItem,
  type ReviewItemOut,
  type ReviewKind,
} from "../../services/api";
import type {
  ActivityCancelTarget,
  ActivityReviewTarget,
  ActivityToastState,
} from "../../types/types";
import { Link } from "react-router-dom";
import { FaBookOpen, FaCalendarDays, FaXmark } from "react-icons/fa6";
import { useTranslation } from "react-i18next";
import { getErrorMessage } from "../../i18n/errorMessage";
import "./activities.css";

const formatDate = (value: string, locale: string) =>
  new Date(
    value.length === 10 ? `${value}T00:00:00` : value,
  ).toLocaleDateString(locale);

// Le date degli eventi sono YYYY-MM-DD: il confronto lessicografico funziona
const todayIso = () => {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
};

const errorMessage = (error: unknown) =>
  getErrorMessage(error instanceof Error ? error : new Error(String(error)));

const Activities = () => {
  const { t, i18n } = useTranslation("activities");
  const dateLocale = i18n.resolvedLanguage === "en" ? "en-GB" : "it-IT";
  const isLoggedIn = getToken() !== null;
  const today = todayIso();
  const [bookings, setBookings] = useState<EventBookingItem[]>([]);
  const [loans, setLoans] = useState<MyLoanItem[]>([]);
  const [reviews, setReviews] = useState<ReviewItemOut[]>([]);
  const [loading, setLoading] = useState(isLoggedIn);
  const [error, setError] = useState<Error | null>(null);
  const [cancelTarget, setCancelTarget] = useState<ActivityCancelTarget | null>(
    null,
  );
  const [cancelling, setCancelling] = useState(false);
  const [reviewTarget, setReviewTarget] = useState<ActivityReviewTarget | null>(
    null,
  );
  const [savingReview, setSavingReview] = useState(false);
  const [toast, setToast] = useState<ActivityToastState | null>(null);
  const closeToast = useCallback(() => setToast(null), []);

  useEffect(() => {
    let active = true;
    if (!isLoggedIn)
      return () => {
        active = false;
      };

    Promise.all([getMyEventBookings(), getMyLoans(), getMyReviews()])
      .then(([bookingsData, loansData, reviewsData]) => {
        if (!active) return;
        setBookings(bookingsData);
        setLoans(loansData.filter((loan) => loan.returned_at === null));
        setReviews(reviewsData);
      })
      .catch((err: unknown) => {
        if (active)
          setError(err instanceof Error ? err : new Error(String(err)));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [isLoggedIn]);

  const findReview = (kind: ReviewKind, targetId: number | null) =>
    reviews.find(
      (review) => review.kind === kind && review.target_id === targetId,
    );

  const reviewStatusLabel = (review: ReviewItemOut | undefined) => {
    if (!review) return t("reviewNone");
    return t(
      review.status === "approved" ? "reviewPublished" : "reviewPending",
    );
  };

  const openReview = (target: ActivityReviewTarget) => setReviewTarget(target);

  const saveReview = async (rating: number, comment: string) => {
    if (!reviewTarget) return;
    setSavingReview(true);
    try {
      const saved = reviewTarget.existing
        ? await updateReview(reviewTarget.existing.id, { rating, comment })
        : await createReview({
            kind: reviewTarget.kind,
            target_id: reviewTarget.targetId,
            rating,
            comment,
          });
      setReviews((current) => [
        saved,
        ...current.filter((review) => review.id !== saved.id),
      ]);
      setToast({ id: Date.now(), type: "success", text: t("reviewSaved") });
      setReviewTarget(null);
    } catch (err) {
      setToast({ id: Date.now(), type: "error", text: errorMessage(err) });
    } finally {
      setSavingReview(false);
    }
  };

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
        setBookings((current) =>
          current.filter((booking) => booking.id !== id),
        );
      }
      setToast({ id: Date.now(), type: "success", text: t("cancelSuccess") });
    } catch (err) {
      setToast({ id: Date.now(), type: "error", text: errorMessage(err) });
    } finally {
      setCancelling(false);
      setCancelTarget(null);
    }
  };

  const cancelButton = (
    kind: ActivityCancelTarget["kind"],
    id: number,
    title: string,
  ) => (
    <button
      type="button"
      className="activities-cancel-button"
      aria-label={t("cancelAction", { title })}
      title={t("cancelAction", { title })}
      onClick={(event) => {
        // Evita che il click si propaghi alla riga, che apre la recensione
        event.stopPropagation();
        setCancelTarget({ kind, id, title });
      }}
    >
      <FaXmark aria-hidden="true" />
    </button>
  );

  if (!isLoggedIn) {
    return (
      <div className="activities">
        <h1 className="activities-title">
          <span className="activities-icon">
            <FaBookOpen />
          </span>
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
        <span className="activities-icon">
          <FaBookOpen />
        </span>
        {t("title")}
      </h1>
      <p className="activities-description">{t("description")}</p>
      {loading && <Loader label={t("loading")} />}
      {error && (
        <p role="alert">{t("loadError", { error: getErrorMessage(error) })}</p>
      )}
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
              <>
                <p className="activities-hint">{t("bookingsReviewHint")}</p>
                <InfoTable
                  caption={t("eventBookingsCaption", {
                    number: bookings.length,
                  })}
                  headers={[
                    t("id"),
                    t("event"),
                    t("eventDate"),
                    t("seats"),
                    t("bookedOn"),
                    t("review"),
                    t("actions"),
                  ]}
                  rows={bookings.map((booking, index) => {
                    const isPast = booking.event.event_date < today;
                    return [
                      index + 1,
                      booking.event.title,
                      formatDate(booking.event.event_date, dateLocale),
                      booking.seats,
                      formatDate(booking.created_at, dateLocale),
                      isPast
                        ? reviewStatusLabel(
                            findReview("event", booking.event.id),
                          )
                        : t("reviewAfterEvent"),
                      cancelButton("booking", booking.id, booking.event.title),
                    ];
                  })}
                  onRowClick={(index) => {
                    const booking = bookings[index];
                    if (booking.event.event_date >= todayIso()) {
                      setToast({
                        id: Date.now(),
                        type: "error",
                        text: t("reviewEventLater"),
                      });
                      return;
                    }
                    openReview({
                      kind: "event",
                      targetId: booking.event.id,
                      subject: booking.event.title,
                      existing: findReview("event", booking.event.id),
                    });
                  }}
                />
              </>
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
              <>
                <p className="activities-hint">{t("loansReviewHint")}</p>
                <InfoTable
                  caption={t("loansCaption", { number: loans.length })}
                  headers={[
                    t("id"),
                    t("book"),
                    t("author"),
                    t("startDate"),
                    t("dueDate"),
                    t("review"),
                    t("actions"),
                  ]}
                  rows={loans.map((loan, index) => [
                    index + 1,
                    loan.book.title,
                    loan.book.author,
                    formatDate(loan.start_date, dateLocale),
                    formatDate(loan.due_date, dateLocale),
                    reviewStatusLabel(findReview("book", loan.book.id)),
                    cancelButton("loan", loan.id, loan.book.title),
                  ])}
                  onRowClick={(index) => {
                    const loan = loans[index];
                    openReview({
                      kind: "book",
                      targetId: loan.book.id,
                      subject: loan.book.title,
                      existing: findReview("book", loan.book.id),
                    });
                  }}
                />
              </>
            )}
          </section>

          <section className="activities-section activities-site-feedback">
            <p>{t("siteFeedbackText")}</p>
            <div className="activities-site-feedback-actions">
              <span className="activities-review-status">
                {reviewStatusLabel(findReview("site", null))}
              </span>
              <CustomButton
                type="button"
                onClick={() =>
                  openReview({
                    kind: "site",
                    targetId: null,
                    subject: t("siteFeedbackSubject"),
                    existing: findReview("site", null),
                  })
                }
              >
                {findReview("site", null)
                  ? t("siteFeedbackEdit")
                  : t("siteFeedbackWrite")}
              </CustomButton>
            </div>
          </section>
        </>
      )}
      {cancelTarget && (
        <Modal
          onClose={() => !cancelling && setCancelTarget(null)}
          title={t("cancelTitle")}
          paragraph={t(
            cancelTarget.kind === "loan"
              ? "cancelLoanQuestion"
              : "cancelBookingQuestion",
            { title: cancelTarget.title },
          )}
          onConfirm={confirmCancel}
          confirmLabel={t("confirmCancel")}
          confirmDisabled={cancelling}
        />
      )}
      {reviewTarget && (
        <ReviewModal
          title={t("reviewModalTitle")}
          subject={reviewTarget.subject}
          initialRating={reviewTarget.existing?.rating}
          initialComment={reviewTarget.existing?.comment}
          submitting={savingReview}
          onClose={() => setReviewTarget(null)}
          onSubmit={saveReview}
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
