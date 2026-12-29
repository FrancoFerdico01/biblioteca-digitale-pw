import { useEffect, useRef, useState, type FormEvent } from "react";
import Brand from "../../components/brand/Brand";
import InputCustom from "../../components/inputCustom/InputCustom";
import CustomButton from "../../components/customButton/CustomButton";
import { ApiError, resetPassword } from "../../services/api";
import { Link, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import type { ResetPasswordFormProps } from "../../types/interface";
import type { ResetPasswordError, ResetPasswordStatus } from "../../types/types";
import "../../components/form/form.css";
import "./passwordReset.css";

const ResetPasswordForm = ({ token }: ResetPasswordFormProps) => {
  const { t } = useTranslation("passwordReset");
  const [status, setStatus] = useState<ResetPasswordStatus>(token ? "form" : "invalid");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<ResetPasswordError | null>(null);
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
    if (sendingRef.current || !token) return;
    const data = new FormData(event.currentTarget);
    const password = String(data.get("password") ?? "");
    const confirm = String(data.get("confirm") ?? "");
    setError(null);
    const passwordLength = Array.from(password).length;
    if (passwordLength < 8 || passwordLength > 128 || !password.trim()) {
      setError("passwordError");
      return;
    }
    if (password !== confirm) {
      setError("mismatch");
      return;
    }
    sendingRef.current = true;
    setSending(true);
    try {
      await resetPassword(token, password);
      if (mountedRef.current) setStatus("success");
    } catch (err) {
      if (mountedRef.current) {
        if (err instanceof ApiError && err.status === 400) setStatus("invalid");
        else setError("genericError");
      }
    } finally {
      sendingRef.current = false;
      if (mountedRef.current) setSending(false);
    }
  };

  return (
    <div className="password-reset-container">
      <div className="form">
        <div className="form-header">
          <Brand />
          <p className="form-header-text">
            {status === "form" && t("resetTitle")}
            {status === "success" && t("successTitle")}
            {status === "invalid" && t("invalidTitle")}
          </p>
        </div>

        {status === "form" && (
          <form className="form-body" onSubmit={handleSubmit} noValidate aria-busy={sending}>
            <p className="password-reset-text">{t("resetText")}</p>
            <InputCustom type="password" name="password" required label={t("newPassword")} autoComplete="new-password" maxChars={128} />
            <InputCustom type="password" name="confirm" required label={t("confirmPassword")} autoComplete="new-password" maxChars={128} />
            {error && <p className="password-reset-error" role="alert">{t(error)}</p>}
            <CustomButton type="submit" disabled={sending}>{t(sending ? "saving" : "save")}</CustomButton>
          </form>
        )}
        {status === "success" && (
          <>
            <p className="password-reset-text" role="status">{t("successText")}</p>
            <Link className="form-link" to="/login">{t("goToLogin")}</Link>
          </>
        )}
        {status === "invalid" && (
          <>
            <p className="password-reset-text" role="alert">{t("invalidText")}</p>
            <Link className="form-link" to="/forgot-password">{t("requestNew")}</Link>
          </>
        )}
      </div>
    </div>
  );
};

const ResetPassword = () => {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token");

  // Un nuovo link deve ripartire dal form, senza conservare lo stato del precedente.
  return <ResetPasswordForm key={token ?? ""} token={token} />;
};

export default ResetPassword;
