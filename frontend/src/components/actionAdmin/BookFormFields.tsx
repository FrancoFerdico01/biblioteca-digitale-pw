import InputCustom from "../inputCustom/InputCustom";
import { useTranslation } from "react-i18next";

const BookFormFields = () => {
  const { t } = useTranslation("actionAdmin");

  return (
    <>
      <div className="actionAdmin-form-row">
        <InputCustom label={t("bookTitle")} type="text" name="libro_titolo" required />
        <InputCustom label={t("bookDescription")} type="text" name="libro_descrizione" />
      </div>
      <div className="actionAdmin-form-row">
        <InputCustom label={t("author")} type="text" name="libro_autore" required />
        <InputCustom label={t("genre")} type="text" name="libro_genere" />
      </div>
      <div className="actionAdmin-form-row">
        <InputCustom label={t("copies")} type="number" name="libro_copie" required />
        <InputCustom label={t("pickupLocation")} type="text" name="libro_ritiro" />
      </div>
      <div className="actionAdmin-form-row">
        <InputCustom label={t("bookImage")} type="file" name="immagine_libro" accept="image/*" />
      </div>
    </>
  );
};

export default BookFormFields;
