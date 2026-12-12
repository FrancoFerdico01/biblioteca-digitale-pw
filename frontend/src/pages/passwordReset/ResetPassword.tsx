import { useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import Brand from "../../components/brand/Brand";
import InputCustom from "../../components/inputCustom/InputCustom";
import CustomButton from "../../components/customButton/CustomButton";
import "../../components/form/form.css";
import { ApiError, resetPassword } from "../../services/api";
import "./passwordReset.css";

type Status = "form" | "success" | "invalid";

const ResetPassword = () => {
  const { t } = useTranslation("passwordReset");
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token");
  // Senza token il link non è valido: non mostriamo il form
  const [status, setStatus] = useState<Status>(token ? "form" : "invalid");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (sending || !token) return;
    const data = new FormData(e.currentTarget);
    const password = String(data.get("password") ?? "");
    const confirm = String(data.get("confirm") ?? "");
    setError(null);
    if (password.trim().length < 8) {
      setError(t("passwordShort"));
      return;
    }
    if (password !== confirm) {
      setError(t("mismatch"));
      return;
    }
    setSending(true);
    try {
      await resetPassword(token, password);
      setStatus("success");
    } catch (err) {
      if (err instanceof ApiError && err.status === 400) setStatus("invalid");
      else setError(t("genericError"));
    } finally {
      setSending(false);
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
          <form className="form-body" onSubmit={handleSubmit} noValidate>
            <p className="password-reset-text">{t("resetText")}</p>
            <InputCustom type="password" name="password" required label={t("newPassword")} autoComplete="new-password" />
            <InputCustom type="password" name="confirm" required label={t("confirmPassword")} autoComplete="new-password" />
            {error && <p style={{ color: "red" }}>{error}</p>}
            <CustomButton type="submit" disabled={sending}>{t("save")}</CustomButton>
          </form>
        )}
        {status === "success" && (
          <>
            <p className="password-reset-text">{t("successText")}</p>
            <Link className="form-link" to="/login">{t("goToLogin")}</Link>
          </>
        )}
        {status === "invalid" && (
          <>
            <p className="password-reset-text">{t("invalidText")}</p>
            <Link className="form-link" to="/forgot-password">{t("requestNew")}</Link>
          </>
        )}
      </div>
    </div>
  );
};

export default ResetPassword;
