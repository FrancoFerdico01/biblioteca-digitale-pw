import type { RegisterData } from "../../services/api";

type RegistrationField = keyof RegisterData;
export type RegistrationErrors = Partial<Record<RegistrationField, string>>;

export function validateRegistration(data: RegisterData, emailIsValid: boolean): RegistrationErrors {
  const errors: RegistrationErrors = {};
  if (!data.first_name || Array.from(data.first_name).length > 50) errors.first_name = "nameError";
  if (!data.last_name || Array.from(data.last_name).length > 50) errors.last_name = "nameError";
  if (!emailIsValid || !/^[^@\s]+@[^@\s.]+(?:\.[^@\s.]+)+$/.test(data.email)) {
    errors.email = "emailError";
  }
  const digits = data.phone.replace(/[^0-9]/g, "").length;
  if (
    !/^\+?[0-9][0-9 ()-]*$/.test(data.phone) ||
    digits < 6 ||
    digits > 15 ||
    data.phone.length > 20
  ) {
    errors.phone = "phoneError";
  }
  const passwordLength = Array.from(data.password).length;
  if (passwordLength < 8 || passwordLength > 128 || !data.password.trim()) {
    errors.password = "passwordError";
  }
  return errors;
}
