import { useCallback, useEffect, useState, type FormEvent } from "react";
import Brand from "../brand/Brand";
import InputCustom from "../inputCustom/InputCustom";
import CustomButton from "../customButton/CustomButton";
import RegisterFields from "./RegisterFields";
import Toast from "../toast/Toast";
import {
  ApiError,
  getMe,
  login,
  register,
  type RegisterData,
} from "../../services/api";
import type { FormProps, RegistrationErrors } from "../../types/interface";
import { validateRegistration } from "./registrationValidation";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { getErrorMessage } from "../../i18n/errorMessage";
import "./form.css";

const Form = ({ headerText, buttonText, linkText }: FormProps) => {
  const { t } = useTranslation("form");
  const location = useLocation();
  const navigate = useNavigate();
  const [error, setError] = useState<ApiError | "unexpected" | null>(null);
  const [fieldErrors, setFieldErrors] = useState<RegistrationErrors>({});
  const [sending, setSending] = useState(false);
  const [toast, setToast] = useState<{
    id: number;
    type: "success" | "error";
    text: string;
  } | null>(null);
  // Dopo la registrazione il pulsante resta disattivato finché non si cambia pagina
  const [sent, setSent] = useState(false);

  const closeToast = useCallback(() => setToast(null), []);

  const isLogin = location.pathname === "/login";
  const isRegister = location.pathname === "/register";

  useEffect(() => {
    setSent(false);
  }, [location.pathname]);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (sending || sent) return;
    setError(null);
    const form = e.currentTarget;
    const data = new FormData(form);
    const email = String(data.get("email") ?? "").trim();
    const password = String(data.get("password") ?? "");
    const registration: RegisterData = {
      first_name: String(data.get("first_name") ?? "").trim(),
      last_name: String(data.get("last_name") ?? "").trim(),
      email,
      phone: String(data.get("phone") ?? "").trim(),
      password,
    };
    if (isRegister) {
      const emailInput = form.elements.namedItem("email");
      const errors = validateRegistration(
        registration,
        emailInput instanceof HTMLInputElement && emailInput.validity.valid,
      );
      setFieldErrors(errors);
      const firstInvalid = Object.keys(errors)[0];
      if (firstInvalid) {
        const field = form.elements.namedItem(firstInvalid);
        if (field instanceof HTMLElement) field.focus();
        return;
      }
    }

    setSending(true);
    try {
      if (isRegister) {
        await register(registration);
        // Nessun login e nessun utente creato: l'account nasce solo dopo la conferma dal link ricevuto via email
        form.reset();
        setFieldErrors({});
        setSent(true);
        setToast({
          id: Date.now(),
          type: "success",
          text: t("verificationSent", { email }),
        });
        return;
      }
      await login(email, password);
      const me = await getMe();
      navigate(me.is_admin ? "/dashboard" : "/");
    } catch (err) {
      if (
        isRegister &&
        err instanceof ApiError &&
        err.status === 409 &&
        err.message === "Email già registrata"
      ) {
        setFieldErrors({ email: "emailTaken" });
        const field = form.elements.namedItem("email");
        if (field instanceof HTMLElement) field.focus();
      } else {
        setError(err instanceof ApiError ? err : "unexpected");
      }
    } finally {
      setSending(false);
    }
  };

  const clearFieldError = (field: keyof RegisterData) => {
    setFieldErrors((previous) => {
      const next = { ...previous };
      delete next[field];
      return next;
    });
  };

  return (
    <form
      className="form"
      noValidate={isRegister}
      onSubmit={isLogin || isRegister ? handleSubmit : undefined}
    >
      <div className="form-header">
        <Brand />
        <p className="form-header-text">{headerText}</p>
      </div>
      <div className="form-body">
        {isLogin && (
          <>
            <div>
              <InputCustom type="email" required label={t("email")} maxChars={254} />
            </div>
            <div>
              <InputCustom type="password" required label={t("password")} maxChars={128} />
            </div>
          </>
        )}
        {isRegister && (
          <RegisterFields
            errors={fieldErrors}
            onFieldChange={clearFieldError}
          />
        )}
      </div>
      {error && (
        <p role="alert" style={{ color: "red" }}>
          {error === "unexpected"
            ? t("unexpectedError")
            : getErrorMessage(error)}
        </p>
      )}
      <CustomButton type="submit" disabled={sending || sent}>
        {buttonText}
      </CustomButton>
      {isLogin && (
        <div className="form-links">
          <Link className="form-link" to="/register">
            {t("noAccount")}
          </Link>
          {linkText && (
            <Link className="form-link" to="/forgot-password">
              {linkText}
            </Link>
          )}
        </div>
      )}
      {toast && (
        <Toast
          key={toast.id}
          message={toast.text}
          type={toast.type}
          duration={6000}
          onClose={closeToast}
        />
      )}
    </form>
  );
};

export default Form;
