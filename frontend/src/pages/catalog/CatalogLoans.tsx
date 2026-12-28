import InfoTable from "../../components/infoTable/InfoTable";
import { FaTrashCan } from "react-icons/fa6";
import { useTranslation } from "react-i18next";
import type { LoanItem } from "../../services/api";
import type { CatalogLoansProps } from "../../types/interface";
import type { LoanStatus } from "../../types/types";

const STATUS_ORDER: LoanStatus[] = ["onTime", "dueSoon", "overdue"];

const parseDate = (value: string) => new Date(value.length === 10 ? `${value}T00:00:00` : value);

// Il prestito è in scadenza dopo metà del periodo e scaduto dopo la data prevista.
const getLoanStatus = (loan: LoanItem): LoanStatus => {
  const today = new Date(new Date().toDateString());
  const start = parseDate(loan.start_date).getTime();
  const due = parseDate(loan.due_date).getTime();
  if (today.getTime() > due) return "overdue";
  return today.getTime() - start > (due - start) / 2 ? "dueSoon" : "onTime";
};

const CatalogLoans = ({ loans, onCancel }: CatalogLoansProps) => {
  const { t, i18n } = useTranslation("catalog");
  const dateLocale = i18n.resolvedLanguage === "en" ? "en-GB" : "it-IT";

  if (loans.length === 0) {
    return <p className="catalog-description">{t("noLoans")}</p>;
  }

  return (
    <>
      <InfoTable
        caption={t("loansTitle")}
        headers={[t("bookColumn"), t("userColumn"), t("loanDate"), t("dueDate"), t("status"), t("actions")]}
        rows={loans.map((loan) => {
          const status = getLoanStatus(loan);
          return [
            loan.book.title,
            `${loan.user.first_name} ${loan.user.last_name}`,
            parseDate(loan.start_date).toLocaleDateString(dateLocale),
            parseDate(loan.due_date).toLocaleDateString(dateLocale),
            <span
              className={`catalog-status catalog-status--${status}`}
              role="img"
              aria-label={t(`status_${status}`)}
              title={t(`status_${status}`)}
            >
              <span className="catalog-status-dot" />
            </span>,
            <button
              type="button"
              className="catalog-loan-cancel"
              aria-label={t("cancelLoanAction", { title: loan.book.title })}
              title={t("cancelLoanAction", { title: loan.book.title })}
              onClick={() => onCancel(loan)}
            >
              <FaTrashCan aria-hidden="true" />
            </button>,
          ];
        })}
      />
      <div className="catalog-legend">
        {STATUS_ORDER.map((status) => (
          <span key={status} className={`catalog-status catalog-status--${status}`}>
            <span className="catalog-status-dot" aria-hidden="true" />
            {t(`status_${status}`)}
          </span>
        ))}
      </div>
    </>
  );
};

export default CatalogLoans;
