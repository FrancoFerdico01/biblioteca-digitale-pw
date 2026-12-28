import { useEffect, useRef, useState } from "react";
import CustomButton from "../../components/customButton/CustomButton";
import { Link, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ApiError, verifyEmail } from "../../services/api";
import type { VerifyEmailContentProps } from "../../types/interface";
import type { VerifyEmailStatus } from "../../types/types";
import "./verifyEmail.css";

const VerifyEmailContent = ({ token }: VerifyEmailContentProps) => {
  const { t } = useTranslation("verifyEmail");
  const [status, setStatus] = useState<VerifyEmailStatus>(token ? "loading" : "invalid");
  const [attempt, setAttempt] = useState(0);
  const requestRef = useRef<ReturnType<typeof verifyEmail> | null>(null);

  useEffect(() => {
    if (!token) return;
    let active = true;
    // Strict Mode riesegue l'effetto: riutilizziamo la richiesta già avviata.
    const request = requestRef.current ?? verifyEmail(token);
    requestRef.current = request;
    request
      .then(() => {
        if (active) setStatus("success");
      })
      .catch((error: unknown) => {
        if (active) {
          setStatus(error instanceof ApiError && (error.status === 400 || error.status === 422) ? "invalid" : "error");
        }
      });
    return () => {
      active = false;
    };
  }, [token, attempt]);

  const retry = () => {
    requestRef.current = null;
    setStatus("loading");
    setAttempt((previous) => previous + 1);
  };

  return (
    <div className="verify-email-container">
      <div className="verify-email">
        {status === "loading" && <p role="status">{t("loading")}</p>}
        {status === "success" && (
          <>
            <h2 className="verify-email-title">{t("successTitle")}</h2>
            <p className="verify-email-text" role="status">{t("successText")}</p>
            <Link className="verify-email-link" to="/login">{t("goToLogin")}</Link>
          </>
        )}
        {status === "invalid" && (
          <>
            <h2 className="verify-email-title">{t("errorTitle")}</h2>
            <p className="verify-email-text" role="alert">{t("errorText")}</p>
            <Link className="verify-email-link" to="/register">{t("backToRegister")}</Link>
          </>
        )}
        {status === "error" && (
          <>
            <h2 className="verify-email-title">{t("requestErrorTitle")}</h2>
            <p className="verify-email-text" role="alert">{t("requestErrorText")}</p>
            <CustomButton type="button" onClick={retry}>{t("retry")}</CustomButton>
          </>
        )}
      </div>
    </div>
  );
};

const VerifyEmail = () => {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token");

  return <VerifyEmailContent key={token ?? ""} token={token} />;
};

export default VerifyEmail;
