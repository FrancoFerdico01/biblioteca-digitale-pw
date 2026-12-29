import { useEffect, useRef, useState, type FormEvent } from "react";
import Brand from "../../components/brand/Brand";
import InputCustom from "../../components/inputCustom/InputCustom";
import CustomButton from "../../components/customButton/CustomButton";
import { forgotPassword } from "../../services/api";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import "../../components/form/form.css";
import "./passwordReset.css";

const ForgotPassword = () => {
  const { t } = useTranslation("passwordReset");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [hasError, setHasError] = useState(false);
  const sendingRef = useRef(false);
  const mountedRef = useRef(false);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (sendingRef.current || sent) return;
    const email = String(new FormData(event.currentTarget).get("email") ?? "").trim();
    sendingRef.current = true;
    setHasError(false);
    setSending(true);
    try {
      await forgotPassword(email);
      // La conferma non rivela se l'indirizzo è registrato.
      if (mountedRef.current) setSent(true);
    } catch {
      if (mountedRef.current) setHasError(true);
    } finally {
      sendingRef.current = false;
      if (mountedRef.current) setSending(false);
    }
  };

  return (
    <div className="password-reset-container">
      <form className="form" onSubmit={handleSubmit} aria-busy={sending}>
        <div className="form-header">
          <Brand />
          <p className="form-header-text">{t("forgotTitle")}</p>
        </div>
        {sent ? (
          <p className="password-reset-text" role="status">{t("sentText")}</p>
        ) : (
          <>
            <p className="password-reset-text">{t("forgotText")}</p>
            <div className="form-body">
              <InputCustom type="email" name="email" required label={t("email")} autoComplete="email" maxChars={254} />
            </div>
            {hasError && <p className="password-reset-error" role="alert">{t("genericError")}</p>}
            <CustomButton type="submit" disabled={sending}>
              {t(sending ? "sendingLink" : "sendLink")}
            </CustomButton>
          </>
        )}
        <Link className="form-link" to="/login">{t("backToLogin")}</Link>
      </form>
    </div>
  );
};

export default ForgotPassword;
