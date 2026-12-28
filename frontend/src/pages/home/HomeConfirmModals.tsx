import Modal from "../../components/modal/Modal";
import {
  FaBookOpen,
  FaCalendarDays,
  FaClock,
  FaLocationDot,
  FaUsers,
} from "react-icons/fa6";
import { useTranslation } from "react-i18next";
import type { HomeConfirmModalsProps } from "../../types/interface";

const HomeConfirmModals = ({
  event,
  book,
  booking,
  loaning,
  onCloseEvent,
  onCloseBook,
  onConfirmBooking,
  onConfirmLoan,
}: HomeConfirmModalsProps) => {
  const { t, i18n } = useTranslation("home");
  const dateLocale = i18n.resolvedLanguage === "en" ? "en-GB" : "it-IT";

  return (
    <>
      {event && (
        <Modal
          onClose={onCloseEvent}
          title={t("confirmBooking")}
          paragraph={t("bookingQuestion", { title: event.title })}
          details={
            <div className="modal-event-details">
              <span>
                <FaCalendarDays aria-hidden="true" />{" "}
                {new Date(`${event.event_date}T00:00:00`).toLocaleDateString(
                  dateLocale,
                  {
                    weekday: "long",
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                  },
                )}
              </span>
              <span>
                <FaClock aria-hidden="true" /> {event.event_time}
              </span>
              <span>
                <FaLocationDot aria-hidden="true" /> {event.location}
              </span>
              <span>
                <FaUsers aria-hidden="true" />{" "}
                {t("availableSeats", { count: event.available_seats })}
              </span>
            </div>
          }
          onConfirm={onConfirmBooking}
          confirmLabel={t("confirm")}
          confirmDisabled={booking || event.available_seats <= 0}
        />
      )}
      {book && (
        <Modal
          onClose={onCloseBook}
          title={t("confirmLoan")}
          paragraph={t("loanQuestion", { title: book.title })}
          details={
            <div className="modal-event-details">
              <span>
                <FaBookOpen aria-hidden="true" /> {book.author}
              </span>
              <span>
                <FaCalendarDays aria-hidden="true" /> {t("loanDuration")}
              </span>
              <span>
                <FaLocationDot aria-hidden="true" />{" "}
                {book.pickup_location ?? t("pickupLocation")}
              </span>
              <span>
                <FaUsers aria-hidden="true" />{" "}
                {t("availableCopies", { count: book.available_copies })}
              </span>
            </div>
          }
          onConfirm={onConfirmLoan}
          confirmLabel={t("confirm")}
          confirmDisabled={loaning || book.available_copies <= 0}
        />
      )}
    </>
  );
};

export default HomeConfirmModals;
