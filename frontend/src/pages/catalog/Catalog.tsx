import { useCallback, useEffect, useRef, useState } from "react";
import Card from "../../components/card/Card";
import Filter from "../../components/filter/Filter";
import Wrapper from "../../components/wrapper/Wrapper";
import Toast from "../../components/toast/Toast";
import Modal from "../../components/modal/Modal";
import ActionAdmin from "../../components/actionAdmin/ActionAdmin";
import Loader from "../../components/loader/Loader";
import CatalogLoans from "./CatalogLoans";
import {
  ApiError,
  cancelLoan,
  getImageUrl,
  deleteBook,
  getActiveLoans,
  getBooks,
  type BookItem,
  type LoanItem,
} from "../../services/api";
import { MdCalendarMonth } from "react-icons/md";
import { FaCirclePlus } from "react-icons/fa6";
import type { FilterCategory } from "../../types/types";
import { useTranslation } from "react-i18next";
import { getErrorMessage } from "../../i18n/errorMessage";
import "./catalog.css";

const Catalog = () => {
  const { t } = useTranslation("catalog");
  const [books, setBooks] = useState<BookItem[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [category, setCategory] = useState<FilterCategory>("all");
  const [activeLoans, setActiveLoans] = useState<LoanItem[]>([]);
  const [loansLoaded, setLoansLoaded] = useState(false);
  const [loansError, setLoansError] = useState<Error | null>(null);
  const [loanTarget, setLoanTarget] = useState<LoanItem | null>(null);
  const [cancellingLoan, setCancellingLoan] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<BookItem | null>(null);
  const [deleting, setDeleting] = useState(false);
  const mounted = useRef(false);
  const booksRequest = useRef(0);
  const loansRequest = useRef(0);
  const cancellingRef = useRef(false);
  const deletingRef = useRef(false);

  const loadBooks = useCallback(() => {
    if (!mounted.current) return;
    const request = ++booksRequest.current;
    setError(null);
    getBooks()
      .then((result) => {
        if (mounted.current && request === booksRequest.current)
          setBooks(result);
      })
      .catch((err: unknown) => {
        if (mounted.current && request === booksRequest.current) {
          setError(err instanceof Error ? err : new Error(String(err)));
        }
      })
      .finally(() => {
        if (mounted.current && request === booksRequest.current)
          setLoaded(true);
      });
  }, []);

  const loadLoans = useCallback(() => {
    if (!mounted.current) return;
    const request = ++loansRequest.current;
    setLoansError(null);
    getActiveLoans()
      .then((result) => {
        if (mounted.current && request === loansRequest.current)
          setActiveLoans(result);
      })
      .catch((err: unknown) => {
        if (mounted.current && request === loansRequest.current) {
          setLoansError(err instanceof Error ? err : new Error(String(err)));
        }
      })
      .finally(() => {
        if (mounted.current && request === loansRequest.current)
          setLoansLoaded(true);
      });
  }, []);

  useEffect(() => {
    mounted.current = true;
    loadBooks();
    loadLoans();
    return () => {
      mounted.current = false;
      // Ignora le risposte di richieste precedenti o della pagina smontata.
      booksRequest.current++;
      loansRequest.current++;
    };
  }, [loadBooks, loadLoans]);

  const [toast, setToast] = useState<
    | {
        id: number;
        type: "success";
        key: "deleteSuccess" | "loanCancelSuccess";
      }
    | { id: number; type: "error"; error: ApiError }
    | { id: number; type: "error"; key: "unexpectedError" }
    | null
  >(null);
  const closeToast = useCallback(() => setToast(null), []);

  const confirmDelete = async () => {
    if (!deleteTarget || deletingRef.current) return;
    const book = deleteTarget;
    deletingRef.current = true;
    setDeleting(true);
    try {
      await deleteBook(book.id);
      if (!mounted.current) return;
      setBooks((current) => current.filter((item) => item.id !== book.id));
      loadBooks();
      setToast({ id: Date.now(), type: "success", key: "deleteSuccess" });
    } catch (err) {
      if (!mounted.current) return;
      setToast(
        err instanceof ApiError
          ? { id: Date.now(), type: "error", error: err }
          : { id: Date.now(), type: "error", key: "unexpectedError" },
      );
    } finally {
      deletingRef.current = false;
      if (mounted.current) {
        setDeleting(false);
        setDeleteTarget(null);
      }
    }
  };

  const confirmCancelLoan = async () => {
    if (!loanTarget || cancellingRef.current) return;
    cancellingRef.current = true;
    setCancellingLoan(true);
    try {
      await cancelLoan(loanTarget.id);
      if (!mounted.current) return;
      setActiveLoans((current) =>
        current.filter((loan) => loan.id !== loanTarget.id),
      );
      loadLoans();
      // Annullando il prestito la copia torna disponibile
      loadBooks();
      setToast({ id: Date.now(), type: "success", key: "loanCancelSuccess" });
    } catch (err) {
      if (!mounted.current) return;
      setToast(
        err instanceof ApiError
          ? { id: Date.now(), type: "error", error: err }
          : { id: Date.now(), type: "error", key: "unexpectedError" },
      );
    } finally {
      cancellingRef.current = false;
      if (mounted.current) {
        setCancellingLoan(false);
        setLoanTarget(null);
      }
    }
  };

  const matchesTerm = (term: string, ...fields: string[]) =>
    term === "" || fields.some((field) => field.toLowerCase().includes(term));

  const term = searchTerm.trim().toLowerCase();

  const visibleBooks =
    category !== "books"
      ? books.filter((book) =>
          matchesTerm(
            term,
            book.title,
            book.author,
            book.genre ?? "",
            book.pickup_location ?? "",
          ),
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
      <p className="catalog-description">{t("description")}</p>
      {error && (
        <p className="catalog-description" role="alert">
          {t("loadError", { error: getErrorMessage(error) })}
        </p>
      )}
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
                onDelete={() => setDeleteTarget(book)}
              />
            )}
          />
        )}
      </div>
      <div className="catalog-loans">
        <h2 className="catalog-title">{t("loansTitle")}</h2>
        <p className="catalog-description">{t("loansDescription")}</p>
        {!loansLoaded && !loansError && <Loader />}
        {loansError && (
          <p className="catalog-description" role="alert">
            {t("loansLoadError", { error: getErrorMessage(loansError) })}
          </p>
        )}
        {loansLoaded && !loansError && (
          <CatalogLoans loans={activeLoans} onCancel={setLoanTarget} />
        )}
      </div>
      <div className="catalog-new">
        <h2 className="catalog-title">
          <span className="catalog-icon">
            <FaCirclePlus />
          </span>
          {t("addBook")}
        </h2>
        <p className="catalog-description">{t("addDescription")}</p>
        <ActionAdmin
          kind="book"
          title={t("publishTitle")}
          subtitle={t("publishDescription")}
          onPublished={loadBooks}
        />
      </div>
      {deleteTarget && (
        <Modal
          onClose={() => {
            if (!deletingRef.current) setDeleteTarget(null);
          }}
          title={t("deleteTitle")}
          paragraph={t("deleteConfirm", { title: deleteTarget.title })}
          onConfirm={confirmDelete}
          confirmLabel={t("deleteAction")}
          confirmDisabled={deleting}
        />
      )}
      {loanTarget && (
        <Modal
          onClose={() => !cancellingLoan && setLoanTarget(null)}
          title={t("cancelLoanTitle")}
          paragraph={t("cancelLoanQuestion", {
            title: loanTarget.book.title,
            name: `${loanTarget.user.first_name} ${loanTarget.user.last_name}`,
          })}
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
