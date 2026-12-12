import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import Brand from "../../components/brand/Brand";
import InputCustom from "../../components/inputCustom/InputCustom";
import CustomButton from "../../components/customButton/CustomButton";
import "../../components/form/form.css";
import { forgotPassword } from "../../services/api";
import "./passwordReset.css";

const ForgotPassword = () => {
  const { t } = useTranslation("passwordReset");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (sending || sent) return;
    const email = String(new FormData(e.currentTarget).get("email") ?? "").trim();
    setError(null);
    setSending(true);
    try {
      await forgotPassword(email);
      setSent(true);
    } catch {
      setError(t("genericError"));
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="password-reset-container">
      <form className="form" onSubmit={handleSubmit}>
        <div className="form-header">
          <Brand />
          <p className="form-header-text">{t("forgotTitle")}</p>
        </div>
        {sent ? (
          <p className="password-reset-text">{t("sentText")}</p>
        ) : (
          <>
            <p className="password-reset-text">{t("forgotText")}</p>
            <div className="form-body">
              <InputCustom type="email" required label={t("email")} autoComplete="email" />
            </div>
            {error && <p style={{ color: "red" }}>{error}</p>}
            <CustomButton type="submit" disabled={sending}>{t("sendLink")}</CustomButton>
          </>
        )}
        <Link className="form-link" to="/login">{t("backToLogin")}</Link>
      </form>
    </div>
  );
};

export default ForgotPassword;
