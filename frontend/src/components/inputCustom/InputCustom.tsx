import { useId, useState } from "react";
import { FiEye, FiEyeOff } from "react-icons/fi";
import { useTranslation } from "react-i18next";
import type { InputCustomProps } from "../../types/interface";
import "./inputCustom.css";

const InputCustom = ({
  type,
  name,
  required,
  label,
  value,
  accept,
  autoComplete,
  error,
  onChange,
}: InputCustomProps) => {
  const { t } = useTranslation("common");
  const [passwordVisible, setPasswordVisible] = useState(false);
  const fieldName = name ?? type;
  const uniqueId = useId();
  const inputId = type === "password" ? `${fieldName}-${uniqueId}` : fieldName;
  const input = (
    <input
      placeholder={label}
      type={type === "password" && passwordVisible ? "text" : type}
      id={inputId}
      name={fieldName}
      required={required}
      value={value}
      accept={accept}
      autoComplete={autoComplete}
      onChange={onChange}
      aria-invalid={error ? true : undefined}
      aria-describedby={error ? `${inputId}-error` : undefined}
      className="input-custom"
    />
  );
  const toggleLabel = t(passwordVisible ? "hidePassword" : "showPassword");

  return (
    <div className="input-custom-container">
      <label className="input-custom-label" htmlFor={inputId}>
        {label}:
      </label>
      {type === "password" ? (
        <div className="input-custom-password">
          {input}
          <button
            type="button"
            className="input-custom-password-toggle"
            onClick={() => setPasswordVisible((visible) => !visible)}
            aria-label={toggleLabel}
            aria-controls={inputId}
            title={toggleLabel}
          >
            {passwordVisible ? <FiEyeOff aria-hidden="true" /> : <FiEye aria-hidden="true" />}
          </button>
        </div>
      ) : input}
      {error && <span id={`${inputId}-error`} className="input-custom-error">{error}</span>}
    </div>
  );
};

export default InputCustom;
