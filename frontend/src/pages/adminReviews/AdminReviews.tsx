import { useCallback, useEffect, useRef, useState } from "react";
import Loader from "../../components/loader/Loader";
import Modal from "../../components/modal/Modal";
import Toast from "../../components/toast/Toast";
import AdminReviewsTable from "./AdminReviewsTable";
import {
  approveReview,
  getApprovedReviews,
  getPendingReviews,
  rejectReview,
  type ReviewItemOut,
} from "../../services/api";
import { MdRateReview } from "react-icons/md";
import { useTranslation } from "react-i18next";
import { getErrorMessage } from "../../i18n/errorMessage";
import type { AdminReviewsToastState } from "../../types/types";
import "./adminReviews.css";

const AdminReviews = () => {
  const { t } = useTranslation("adminReviews");
  const [pendingReviews, setPendingReviews] = useState<ReviewItemOut[]>([]);
  const [approvedReviews, setApprovedReviews] = useState<ReviewItemOut[]>([]);
  const [deleteTarget, setDeleteTarget] = useState<ReviewItemOut | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<AdminReviewsToastState | null>(null);
  const [processingIds, setProcessingIds] = useState<ReadonlySet<number>>(new Set());
  const processingRef = useRef(new Set<number>());
  const deletingRef = useRef(false);
  const closeToast = useCallback(() => setToast(null), []);

  useEffect(() => {
    let active = true;
    Promise.all([getPendingReviews(), getApprovedReviews()])
      .then(([pending, approved]) => {
        if (!active) return;
        setPendingReviews(pending);
        setApprovedReviews(approved);
      })
      .catch((err: unknown) => {
        if (active) setError(err instanceof Error ? err : new Error(String(err)));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleDecision = async (review: ReviewItemOut, approve: boolean) => {
    if (processingRef.current.has(review.id)) return;
    processingRef.current.add(review.id);
    setProcessingIds(new Set(processingRef.current));
    try {
      if (approve) {
        const approved = await approveReview(review.id);
        // La lista pubblicata segue l'ordine per data di creazione del backend.
        setApprovedReviews((current) =>
          [approved, ...current.filter((item) => item.id !== approved.id)].sort(
            (a, b) => Date.parse(b.created_at) - Date.parse(a.created_at),
          ),
        );
      } else {
        await rejectReview(review.id);
      }
      setPendingReviews((current) => current.filter((item) => item.id !== review.id));
      setToast({ id: Date.now(), type: "success", text: t(approve ? "approved" : "rejected") });
    } catch (err) {
      setToast({ id: Date.now(), type: "error", text: getErrorMessage(err instanceof Error ? err : new Error(String(err))) });
    } finally {
      processingRef.current.delete(review.id);
      setProcessingIds(new Set(processingRef.current));
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget || deletingRef.current) return;
    const target = deleteTarget;
    deletingRef.current = true;
    setDeleting(true);
    try {
      await rejectReview(target.id);
      setApprovedReviews((current) => current.filter((item) => item.id !== target.id));
      setToast({ id: Date.now(), type: "success", text: t("deleted") });
    } catch (err) {
      setToast({ id: Date.now(), type: "error", text: getErrorMessage(err instanceof Error ? err : new Error(String(err))) });
    } finally {
      deletingRef.current = false;
      setDeleting(false);
      setDeleteTarget(null);
    }
  };

  return (
    <div className="admin-reviews">
      <h1 className="admin-reviews-title">
        <span className="admin-reviews-icon"><MdRateReview /></span>
        {t("title")}
      </h1>
      <p className="admin-reviews-description">{t("description")}</p>
      <h2 className="admin-reviews-section-title">{t("pendingTitle")}</h2>
      {loading && <Loader label={t("loading")} />}
      {error && <p role="alert">{t("loadError", { error: getErrorMessage(error) })}</p>}
      {!loading && !error && (
        pendingReviews.length === 0 ? (
          <p>{t("empty")}</p>
        ) : (
          <AdminReviewsTable
            reviews={pendingReviews}
            pending
            processingIds={processingIds}
            onDecision={handleDecision}
            onDelete={setDeleteTarget}
          />
        )
      )}
      <section className="admin-reviews-section">
        <h2 className="admin-reviews-section-title">{t("approvedTitle")}</h2>
        {!loading && !error && (
          approvedReviews.length === 0 ? (
            <p>{t("approvedEmpty")}</p>
          ) : (
            <AdminReviewsTable
              reviews={approvedReviews}
              pending={false}
              processingIds={processingIds}
              onDecision={handleDecision}
              onDelete={setDeleteTarget}
            />
          )
        )}
      </section>
      {deleteTarget && (
        <Modal
          title={t("deleteTitle")}
          paragraph={t("deleteQuestion", { author: deleteTarget.author_name })}
          onClose={() => {
            if (!deleting) setDeleteTarget(null);
          }}
          onConfirm={confirmDelete}
          confirmDisabled={deleting}
          confirmLabel={t("deleteConfirm")}
        />
      )}
      {toast && (
        <Toast
          key={toast.id}
          message={toast.text}
          type={toast.type}
          onClose={closeToast}
        />
      )}
    </div>
  );
};

export default AdminReviews;
