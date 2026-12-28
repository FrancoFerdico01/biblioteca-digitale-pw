import { FaCalendarAlt } from "react-icons/fa";
import { FaLocationDot, FaUsers } from "react-icons/fa6";
import { PiBookOpenText } from "react-icons/pi";
import { useTranslation } from "react-i18next";
import type { CardMetaProps } from "../../types/interface";

const CardMeta = ({
  available_places,
  available_books,
  location,
  date,
}: CardMetaProps) => {
  const { t } = useTranslation("card");

  return (
    <div className="card-meta">
      {/* available_books identifica le card dei libri; senza, vengono mostrati i posti degli eventi */}
      {available_books !== undefined ? (
        <span className="card-availability">
          <PiBookOpenText aria-hidden="true" />
          {t("availableCopies", { count: available_books })}
        </span>
      ) : (
        <span className="card-availability">
          <FaUsers aria-hidden="true" />
          {t("availableSeats", { count: available_places })}
        </span>
      )}
      <span className="card-location">
        <FaLocationDot aria-hidden="true" />
        {location}
      </span>
      {date && (
        <span className="card-location">
          <FaCalendarAlt aria-hidden="true" />
          {date}
        </span>
      )}
    </div>
  );
};

export default CardMeta;
