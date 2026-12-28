import { ApiError } from "../services/api";
import i18n from "./index";

export const getErrorMessage = (error: Error) => {
  if (error instanceof ApiError) {
    if (error.status === 0) return i18n.t("common:serverUnreachable");
    if (error.status >= 200 && error.status < 300) return i18n.t("common:invalidServerResponse");
  }
  return error.message;
};
