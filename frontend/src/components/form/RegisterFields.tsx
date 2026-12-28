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
          error={errors.password && t(errors.password)}
          onChange={() => onFieldChange("password")}
        />
      </div>
    </>
  );
};

export default RegisterFields;
