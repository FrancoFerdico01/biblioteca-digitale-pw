import { useTranslation } from "react-i18next";
import "./loader.css";

const Loader = ({ label }: { label?: string }) => {
  const { t } = useTranslation("loader");

  return (
    <div className="loader" role="status" aria-live="polite">
      <span className="loader-spinner" aria-hidden="true" />
      <span className="loader-label">{label ?? t("loading")}</span>
    </div>
  );
};

export default Loader;
