import { useCallback, useEffect, useState } from "react";
import { FaCheck, FaTrashCan, FaXmark } from "react-icons/fa6";
import { MdRateReview } from "react-icons/md";
import { useTranslation } from "react-i18next";
import InfoTable from "../../components/infoTable/InfoTable";
import Loader from "../../components/loader/Loader";
import Modal from "../../components/modal/Modal";
import Toast from "../../components/toast/Toast";
import { getErrorMessage } from "../../i18n/errorMessage";
import {
  approveReview,
  getApprovedReviews,
  getPendingReviews,
  rejectReview,
  type ReviewItemOut,
} from "../../services/api";
import "./adminReviews.css";

const AdminReviews = () => {
  const { t } = useTranslation("adminReviews");
  const [pendingReviews, setPendingReviews] = useState<ReviewItemOut[]>([]);
  const [approvedReviews, setApprovedReviews] = useState<ReviewItemOut[]>([]);
  const [deleteTarget, setDeleteTarget] = useState<ReviewItemOut | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ id: number; type: "success" | "error"; text: string } | null>(null);
  const closeToast = useCallback(() => setToast(null), []);

  useEffect(() => {
    Promise.all([getPendingReviews(), getApprovedReviews()])
      .then(([pending, approved]) => {
        setPendingReviews(pending);
        setApprovedReviews(approved);
      })
      .catch((err: Error) => setError(err))
      .finally(() => setLoading(false));
  }, []);

  const moderate = async (review: ReviewItemOut, approve: boolean) => {
    try {
      if (approve) {
        await approveReview(review.id);
        setApprovedReviews(await getApprovedReviews());
      } else {
        await rejectReview(review.id);
      }
      setPendingReviews((current) => current.filter((item) => item.id !== review.id));
      setToast({ id: Date.now(), type: "success", text: t(approve ? "approved" : "rejected") });
    } catch (err) {
      setToast({ id: Date.now(), type: "error", text: getErrorMessage(err as Error) });
    }
  };

  const kindLabel = (kind: ReviewItemOut["kind"]) => t(`kind_${kind}`);

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    const target = deleteTarget;
    setDeleting(true);
    try {
      await rejectReview(target.id);
      setApprovedReviews((current) => current.filter((item) => item.id !== target.id));
      setToast({ id: Date.now(), type: "success", text: t("deleted") });
    } catch (err) {
      setToast({ id: Date.now(), type: "error", text: getErrorMessage(err as Error) });
    } finally {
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
      {error && <p>{t("loadError", { error: getErrorMessage(error) })}</p>}
      {!loading && !error && (
        pendingReviews.length === 0 ? (
          <p>{t("empty")}</p>
        ) : (
          <InfoTable
            caption={t("caption", { number: pendingReviews.length })}
            headers={[t("author"), t("type"), t("target"), t("rating"), t("comment"), t("actions")]}
            rows={pendingReviews.map((review) => [
              review.author_name,
              kindLabel(review.kind),
              review.target_title ?? "—",
              `${review.rating}/5`,
              review.comment,
              <div className="admin-reviews-actions" key="actions">
                <button
                  type="button"
                  className="admin-reviews-button admin-reviews-button--approve"
                  aria-label={t("approveAction")}
                  title={t("approveAction")}
                  onClick={() => moderate(review, true)}
                >
                  <FaCheck aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="admin-reviews-button"
                  aria-label={t("rejectAction")}
                  title={t("rejectAction")}
                  onClick={() => moderate(review, false)}
                >
                  <FaXmark aria-hidden="true" />
                </button>
              </div>,
            ])}
          />
        )
      )}
      <section className="admin-reviews-section">
        <h2 className="admin-reviews-section-title">{t("approvedTitle")}</h2>
        {!loading && !error && (
          approvedReviews.length === 0 ? (
            <p>{t("approvedEmpty")}</p>
          ) : (
            <InfoTable
              caption={t("approvedCaption", { number: approvedReviews.length })}
              headers={[t("author"), t("type"), t("target"), t("rating"), t("comment"), t("actions")]}
              rows={approvedReviews.map((review) => [
                review.author_name,
                kindLabel(review.kind),
                review.target_title ?? t("kind_site"),
                `${review.rating}/5`,
                review.comment,
                <button
                  key="delete"
                  type="button"
                  className="admin-reviews-button"
                  aria-label={t("deleteAction")}
                  title={t("deleteAction")}
                  onClick={() => setDeleteTarget(review)}
                >
                  <FaTrashCan aria-hidden="true" />
                </button>,
              ])}
            />
          )
        )}
      </section>
      {deleteTarget && (
        <Modal
          title={t("deleteTitle")}
          paragraph={t("deleteQuestion", { author: deleteTarget.author_name })}
          onClose={() => setDeleteTarget(null)}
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
