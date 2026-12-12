import Card from "../../components/card/Card";
import Filter from "../../components/filter/Filter";
import Wrapper from "../../components/wrapper/Wrapper";
import { ApiError, cancelLoan, getImageUrl, deleteBook, getActiveLoans, getBooks, type BookItem, type LoanItem } from "../../services/api";
import Toast from "../../components/toast/Toast";
import Modal from "../../components/modal/Modal";
import type { FilterCategory } from "../../types/types";
import { useCallback, useEffect, useState } from "react";
import "./catalog.css";
import { MdCalendarMonth } from "react-icons/md";
import ActionAdmin from "../../components/actionAdmin/ActionAdmin";
import { FaCirclePlus, FaTrashCan } from "react-icons/fa6";
import { useTranslation } from "react-i18next";
import { getErrorMessage } from "../../i18n/errorMessage";
import Loader from "../../components/loader/Loader";
import InfoTable from "../../components/infoTable/InfoTable";

type LoanStatus = "onTime" | "dueSoon" | "overdue";

const STATUS_ORDER: LoanStatus[] = ["onTime", "dueSoon", "overdue"];

const parseDate = (value: string) => new Date(value.length === 10 ? `${value}T00:00:00` : value);

const formatDate = (value: string, locale: string) => parseDate(value).toLocaleDateString(locale);

// Scaduto oltre la data di scadenza; in scadenza dopo metà del periodo di prestito
const getLoanStatus = (loan: LoanItem): LoanStatus => {
  const today = new Date(new Date().toDateString());
  const start = parseDate(loan.start_date).getTime();
  const due = parseDate(loan.due_date).getTime();
  if (today.getTime() > due) return "overdue";
  return today.getTime() - start > (due - start) / 2 ? "dueSoon" : "onTime";
};

const Catalog = () => {
  const { t, i18n } = useTranslation("catalog");
  const dateLocale = i18n.resolvedLanguage === "en" ? "en-GB" : "it-IT";
  const [books, setBooks] = useState<BookItem[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [category, setCategory] = useState<FilterCategory>("all");
  const [activeLoans, setActiveLoans] = useState<LoanItem[]>([]);
  const [loanTarget, setLoanTarget] = useState<LoanItem | null>(null);
  const [cancellingLoan, setCancellingLoan] = useState(false);

  const loadBooks = useCallback(() => {
    getBooks()
      .then(setBooks)
      .catch((err: Error) => setError(err))
      .finally(() => setLoaded(true));
  }, []);

  const loadLoans = useCallback(() => {
    getActiveLoans()
      .then(setActiveLoans)
      .catch(() => setActiveLoans([]));
  }, []);

  useEffect(() => {
    loadBooks();
    // La pagina è dentro AdminLayout e GET /loans richiede un admin lato backend.
    loadLoans();
  }, [loadBooks, loadLoans]);

  const [toast, setToast] = useState<
    | { id: number; type: "success"; key: "deleteSuccess" | "loanCancelSuccess" }
    | { id: number; type: "error"; error: ApiError }
    | { id: number; type: "error"; key: "unexpectedError" }
    | null
  >(null);
  const closeToast = useCallback(() => setToast(null), []);

  const handleDelete = async (book: BookItem) => {
    if (!window.confirm(t("deleteConfirm", { title: book.title }))) return;
    try {
      await deleteBook(book.id);
      loadBooks();
      setToast({ id: Date.now(), type: "success", key: "deleteSuccess" });
    } catch (err) {
      setToast(err instanceof ApiError
        ? { id: Date.now(), type: "error", error: err }
        : { id: Date.now(), type: "error", key: "unexpectedError" });
    }
  };

  const confirmCancelLoan = async () => {
    if (!loanTarget) return;
    setCancellingLoan(true);
    try {
      await cancelLoan(loanTarget.id);
      loadLoans();
      // Annullando il prestito la copia torna disponibile
      loadBooks();
      setToast({ id: Date.now(), type: "success", key: "loanCancelSuccess" });
    } catch (err) {
      setToast(err instanceof ApiError
        ? { id: Date.now(), type: "error", error: err }
        : { id: Date.now(), type: "error", key: "unexpectedError" });
    } finally {
      setCancellingLoan(false);
      setLoanTarget(null);
    }
  };

  const matchesTerm = (term: string, ...fields: string[]) =>
    term === "" || fields.some((field) => field.toLowerCase().includes(term));

  const term = searchTerm.trim().toLowerCase();

  const visibleBooks =
    category !== "books"
      ? books.filter((book) =>
          matchesTerm(term, book.title, book.author, book.genre ?? "", book.pickup_location ?? ""),
        )
      : [];
  return (
    <div className="catalog">
      <h1 className="catalog-title">
        <span className="catalog-icon">
          <MdCalendarMonth />
        </span>
        {t("title")}
      </h1>
      <p className="catalog-description">
        {t("description")}
      </p>
      {error && <p className="catalog-description">{t("loadError", { error: getErrorMessage(error) })}</p>}
      <div className="catalog-list">
        <Filter
          category={category}
          onCategoryChange={setCategory}
          onSearch={setSearchTerm}
          placeholder={t("searchPlaceholder")}
        />
        {!loaded && !error && <Loader />}
        {visibleBooks.length > 0 && (
          <Wrapper
            title={t("availableBooks")}
            items={visibleBooks}
            renderItem={(book) => (
              <Card
                 key={book.id}
                image={getImageUrl(book.image_url)}
                duration={book.genre ?? ""}
                title={book.title}
                description={book.author}
                available_books={book.available_copies}
                location={book.pickup_location ?? ""}
                onDelete={() => handleDelete(book)}
              />
            )}
          />
        )}
      </div>
      <div className="catalog-loans">
        <h2 className="catalog-title">{t("loansTitle")}</h2>
        <p className="catalog-description">{t("loansDescription")}</p>
        {activeLoans.length === 0 ? (
          <p className="catalog-description">{t("noLoans")}</p>
        ) : (
          <>
            <InfoTable
              caption={t("loansTitle")}
              headers={[t("bookColumn"), t("userColumn"), t("loanDate"), t("dueDate"), t("status"), t("actions")]}
              rows={activeLoans.map((loan) => {
                const status = getLoanStatus(loan);
                const name = `${loan.user.first_name} ${loan.user.last_name}`;
                return [
                  loan.book.title,
                  name,
                  formatDate(loan.start_date, dateLocale),
                  formatDate(loan.due_date, dateLocale),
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
                    onClick={() => setLoanTarget(loan)}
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
        )}
      </div>
      <div className="catalog-new">
       <h1 className="catalog-title">
        <span className="catalog-icon">
          <FaCirclePlus />
        </span>
        {t("addBook")}
      </h1>
        <p className="catalog-description">{t("addDescription")}</p>
        <ActionAdmin
          kind="book"
          title={t("publishTitle")}
          subtitle={t("publishDescription")}
          onPublished={loadBooks}
        />
      </div>
      {loanTarget && (
        <Modal
          onClose={() => !cancellingLoan && setLoanTarget(null)}
          title={t("cancelLoanTitle")}
          paragraph={t("cancelLoanQuestion", { title: loanTarget.book.title, name: `${loanTarget.user.first_name} ${loanTarget.user.last_name}` })}
          onConfirm={confirmCancelLoan}
          confirmLabel={t("confirmCancelLoan")}
          confirmDisabled={cancellingLoan}
        />
      )}
      {toast && (
        <Toast
          key={toast.id}
          message={"key" in toast ? t(toast.key) : getErrorMessage(toast.error)}
          type={toast.type}
          onClose={closeToast}
        />
      )}
    </div>
  );
};

export default Catalog;
