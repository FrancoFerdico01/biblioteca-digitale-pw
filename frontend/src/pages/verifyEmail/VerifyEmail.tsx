import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { verifyEmail } from "../../services/api";
import "./verifyEmail.css";

type Status = "loading" | "success" | "error";

const VerifyEmail = () => {
  const { t } = useTranslation("verifyEmail");
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token");
  // Senza token il link non è valido: lo stato iniziale evita un setState dentro l'effetto
  const [status, setStatus] = useState<Status>(token ? "loading" : "error");

  useEffect(() => {
    if (!token) return;
    verifyEmail(token)
      .then(() => setStatus("success"))
      .catch(() => setStatus("error"));
  }, [token]);

  return (
    <div className="verify-email-container">
      <div className="verify-email">
        {status === "loading" && <p>{t("loading")}</p>}
        {status === "success" && (
          <>
            <h2 className="verify-email-title">{t("successTitle")}</h2>
            <p className="verify-email-text">{t("successText")}</p>
            <Link className="verify-email-link" to="/login">{t("goToLogin")}</Link>
          </>
        )}
        {status === "error" && (
          <>
            <h2 className="verify-email-title">{t("errorTitle")}</h2>
            <p className="verify-email-text">{t("errorText")}</p>
            <Link className="verify-email-link" to="/register">{t("backToRegister")}</Link>
          </>
        )}
      </div>
    </div>
  );
};

export default VerifyEmail;
