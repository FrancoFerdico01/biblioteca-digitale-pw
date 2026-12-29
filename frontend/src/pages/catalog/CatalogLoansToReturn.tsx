import InfoTable from "../../components/infoTable/InfoTable";
import { FaCheck } from "react-icons/fa6";
import { useTranslation } from "react-i18next";
import type { LoanItem } from "../../services/api";
import type { CatalogLoansToReturnProps } from "../../types/interface";

const parseDate = (value: string) => new Date(value.length === 10 ? `${value}T00:00:00` : value);

// Il libro va restituito se l'utente lo ha annullato oppure se è scaduto; la copia torna disponibile solo dopo la conferma.
const CatalogLoansToReturn = ({ loans, onConfirmReceipt }: CatalogLoansToReturnProps) => {
  const { t, i18n } = useTranslation("catalog");
  const dateLocale = i18n.resolvedLanguage === "en" ? "en-GB" : "it-IT";

  if (loans.length === 0) {
    return <p className="catalog-description">{t("noReturns")}</p>;
  }

  return (
    <InfoTable
      caption={t("returnsTitle")}
      headers={[t("bookColumn"), t("userColumn"), t("loanDate"), t("dueDate"), t("returnReason"), t("actions")]}
      rows={loans.map((loan: LoanItem) => {
        const cancelled = loan.cancelled_at !== null;
        return [
          loan.book.title,
          `${loan.user.first_name} ${loan.user.last_name}`,
          parseDate(loan.start_date).toLocaleDateString(dateLocale),
          parseDate(loan.due_date).toLocaleDateString(dateLocale),
          cancelled ? (
            <span className="catalog-pending-receipt">{t("returnCancelled")}</span>
          ) : (
            <span className="catalog-status catalog-status--overdue">
              <span className="catalog-status-dot" aria-hidden="true" />
              {t("status_overdue")}
            </span>
          ),
          <button
            type="button"
            className="catalog-loan-receive"
            aria-label={t("receiveLoanAction", { title: loan.book.title })}
            title={t("receiveLoanAction", { title: loan.book.title })}
            onClick={() => onConfirmReceipt(loan)}
          >
            <FaCheck aria-hidden="true" />
          </button>,
        ];
      })}
    />
  );
};

export default CatalogLoansToReturn;
