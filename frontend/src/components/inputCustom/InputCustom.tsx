import { useId, useState } from "react";
import { FiEye, FiEyeOff } from "react-icons/fi";
import { useTranslation } from "react-i18next";
import type { InputCustomProps } from "../../types/interface";
import useCharacterCount from "./useCharacterCount";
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
  maxChars,
  onChange,
}: InputCustomProps) => {
  const { t } = useTranslation("common");
  const [passwordVisible, setPasswordVisible] = useState(false);
  const fieldName = name ?? type;
  const uniqueId = useId();
  const inputId = `${fieldName}-${uniqueId}`;
  const limitMessage = maxChars === undefined ? "" : t("characterLimitError", { max: maxChars });
  const { inputRef, count, overLimit, handleChange } = useCharacterCount({
    value,
    maxChars,
    onChange,
    limitMessage,
  });
  const fieldError = error || (overLimit ? limitMessage : "");

  const describedBy =
    [
      maxChars !== undefined ? `${inputId}-count` : null,
      fieldError ? `${inputId}-error` : null,
    ]
      .filter(Boolean)
      .join(" ") || undefined;

  const input = (
    <input
      ref={inputRef}
      placeholder={label}
      type={type === "password" && passwordVisible ? "text" : type}
      id={inputId}
      name={fieldName}
      required={required}
      value={value}
      accept={accept}
      autoComplete={autoComplete}
      onChange={handleChange}
      aria-invalid={fieldError ? true : undefined}
      aria-describedby={describedBy}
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
            {passwordVisible ? (
              <FiEyeOff aria-hidden="true" />
            ) : (
              <FiEye aria-hidden="true" />
            )}
          </button>
        </div>
      ) : (
        input
      )}
      {maxChars !== undefined && (
        <span id={`${inputId}-count`} className="input-custom-count">
          {t("characterCount", { current: count, max: maxChars })}
        </span>
      )}
      {fieldError && (
        <span id={`${inputId}-error`} className="input-custom-error">
          {fieldError}
        </span>
      )}
    </div>
  );
};

export default InputCustom;
