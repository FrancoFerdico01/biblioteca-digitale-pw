import { useState, type FormEvent } from "react";
import InputCustom from "../inputCustom/InputCustom";
import CustomButton from "../customButton/CustomButton";
import { ApiError, clearToken, getMe, login } from "../../services/api";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { getErrorMessage } from "../../i18n/errorMessage";

const AdminLoginForm = () => {
  const { t } = useTranslation("modal");
  const navigate = useNavigate();
  const [values, setValues] = useState({ email: "", password: "" });
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (sending) return;

    setError("");
    setSending(true);
    try {
      await login(values.email, values.password);
      const user = await getMe();
      if (!user.is_admin) {
        clearToken();
        setError(t("adminOnly"));
        return;
      }
      navigate("/dashboard");
    } catch (err) {
      clearToken();
      setError(
        err instanceof ApiError ? getErrorMessage(err) : t("unexpectedError"),
      );
    } finally {
      setSending(false);
    }
  };

  return (
    <form className="modal-admin-form" onSubmit={handleSubmit}>
      <div className="modal-inputs">
        <InputCustom
          type="email"
          maxChars={254}
          label={t("email")}
          value={values.email}
          onChange={(event) =>
            setValues((previous) => ({
              ...previous,
              email: event.target.value,
            }))
          }
        />
        <InputCustom
          type="password"
          maxChars={128}
          label={t("password")}
          value={values.password}
          onChange={(event) =>
            setValues((previous) => ({
              ...previous,
              password: event.target.value,
            }))
          }
        />
      </div>
      {error && (
        <p role="alert" style={{ color: "red" }}>
          {error}
        </p>
      )}
      <CustomButton type="submit" disabled={sending}>
        {t("login")}
      </CustomButton>
    </form>
  );
};

export default AdminLoginForm;
