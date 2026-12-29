import InputCustom from "../inputCustom/InputCustom";
import { useTranslation } from "react-i18next";

const EventFormFields = () => {
  const { t } = useTranslation("actionAdmin");

  return (
    <>
      <div className="actionAdmin-form-row">
        <InputCustom label={t("eventTitle")} type="text" name="evento_titolo" required maxChars={200} />
        <InputCustom label={t("eventDescription")} type="text" name="evento_descrizione" maxChars={2000} />
      </div>
      <div className="actionAdmin-form-row">
        <InputCustom label={t("eventTime")} type="time" name="evento_ora" required />
        <InputCustom label={t("eventLocation")} type="text" name="evento_luogo" required maxChars={200} />
      </div>
      <div className="actionAdmin-form-row">
        <InputCustom label={t("eventSeats")} type="number" name="evento_partecipanti" required />
        <InputCustom label={t("eventDate")} type="date" name="evento_data" required />
      </div>
      <div className="actionAdmin-form-row">
        <InputCustom label={t("eventImage")} type="file" name="immagine_evento" accept="image/*" />
      </div>
    </>
  );
};

export default EventFormFields;
