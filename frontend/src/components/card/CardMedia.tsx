import { FaTrashCan } from "react-icons/fa6";
import { PiBookOpenText } from "react-icons/pi";
import { useTranslation } from "react-i18next";
import type { CardMediaProps } from "../../types/interface";

const CardMedia = ({ image, duration, title, onDelete }: CardMediaProps) => {
  const { t } = useTranslation("card");

  return (
    <div className="card-media">
      <div className="card-placeholder" aria-hidden="true">
        <PiBookOpenText size={38} />
      </div>
      <img
        src={image}
        alt={title}
        onError={(event) => {
          // Il placeholder resta visibile se l'immagine non può essere caricata
          event.currentTarget.style.display = "none";
        }}
      />
      <span className="card-duration">{duration}</span>
      {onDelete && (
        <button
          type="button"
          className="card-delete-button"
          title={t("delete")}
          aria-label={t("deleteTitle", { title })}
          onClick={onDelete}
        >
          <FaTrashCan size={14} />
        </button>
      )}
    </div>
  );
};

export default CardMedia;
