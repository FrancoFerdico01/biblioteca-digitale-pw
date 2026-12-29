import InputCustom from "../inputCustom/InputCustom";
import type { RegisterFieldsProps } from "../../types/interface";
import { useTranslation } from "react-i18next";

const RegisterFields = ({ errors, onFieldChange }: RegisterFieldsProps) => {
  const { t } = useTranslation("form");

  return (
    <>
      <div>
        <InputCustom
          type="text"
          name="first_name"
          required
          label={t("firstName")}
          autoComplete="given-name"
          maxChars={50}
          error={errors.first_name && t(errors.first_name)}
          onChange={() => onFieldChange("first_name")}
        />
      </div>
      <div>
        <InputCustom
          type="text"
          name="last_name"
          required
          label={t("lastName")}
          autoComplete="family-name"
          maxChars={50}
          error={errors.last_name && t(errors.last_name)}
          onChange={() => onFieldChange("last_name")}
        />
      </div>
      <div>
        <InputCustom
          type="email"
          required
          label={t("email")}
          autoComplete="email"
          maxChars={254}
          error={errors.email && t(errors.email)}
          onChange={() => onFieldChange("email")}
        />
      </div>
      <div>
        <InputCustom
          type="tel"
          name="phone"
          required
          label={t("phone")}
          autoComplete="tel"
          maxChars={20}
          error={errors.phone && t(errors.phone)}
          onChange={() => onFieldChange("phone")}
        />
      </div>
      <div>
        <InputCustom
          type="password"
          required
          label={t("password")}
          autoComplete="new-password"
          maxChars={128}
          error={errors.password && t(errors.password)}
          onChange={() => onFieldChange("password")}
        />
      </div>
    </>
  );
};

export default RegisterFields;
