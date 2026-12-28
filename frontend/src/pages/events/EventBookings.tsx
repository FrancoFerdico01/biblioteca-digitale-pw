import InfoTable from "../../components/infoTable/InfoTable";
import { FaTrashCan } from "react-icons/fa6";
import { useTranslation } from "react-i18next";
import type { EventBookingsProps } from "../../types/interface";

const formatDate = (value: string, locale: string) =>
  new Date(
    value.length === 10 ? `${value}T00:00:00` : value,
  ).toLocaleDateString(locale);

const EventBookings = ({ bookings, onCancel }: EventBookingsProps) => {
  const { t, i18n } = useTranslation("events");
  const dateLocale = i18n.resolvedLanguage === "en" ? "en-GB" : "it-IT";

  if (bookings.length === 0) {
    return <p className="events-description">{t("noBookings")}</p>;
  }

  return (
    <InfoTable
      caption={t("bookingsTitle")}
      headers={[
        t("eventColumn"),
        t("userColumn"),
        t("eventDate"),
        t("seats"),
        t("bookedOn"),
        t("actions"),
      ]}
      rows={bookings.map((booking) => [
        booking.event.title,
        `${booking.user.first_name} ${booking.user.last_name}`,
        formatDate(booking.event.event_date, dateLocale),
        booking.seats,
        new Date(booking.created_at).toLocaleDateString(dateLocale),
        <button
          type="button"
          className="events-booking-cancel"
          aria-label={t("cancelBookingAction", { title: booking.event.title })}
          title={t("cancelBookingAction", { title: booking.event.title })}
          onClick={() => onCancel(booking)}
        >
          <FaTrashCan aria-hidden="true" />
        </button>,
      ])}
    />
  );
};

export default EventBookings;
