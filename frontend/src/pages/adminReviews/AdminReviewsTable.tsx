import InfoTable from "../../components/infoTable/InfoTable";
import type { AdminReviewsTableProps } from "../../types/interface";
import { FaCheck, FaTrashCan, FaXmark } from "react-icons/fa6";
import { useTranslation } from "react-i18next";

const AdminReviewsTable = ({
  reviews,
  pending,
  processingIds,
  onDecision,
  onDelete,
}: AdminReviewsTableProps) => {
  const { t } = useTranslation("adminReviews");

  return (
    <InfoTable
      caption={t(pending ? "caption" : "approvedCaption", { number: reviews.length })}
      headers={[t("author"), t("type"), t("target"), t("rating"), t("comment"), t(pending ? "reviewActions" : "actions")]}
      rows={reviews.map((review) => [
        review.author_name,
        t(`kind_${review.kind}`),
        review.target_title ?? (pending ? "—" : t("kind_site")),
        `${review.rating}/5`,
        review.comment,
        pending ? (
          <div className="admin-reviews-actions" key="actions">
            <button
              type="button"
              className="admin-reviews-button admin-reviews-button--approve"
              aria-label={t("approveAction")}
              title={t("approveAction")}
              disabled={processingIds.has(review.id)}
              onClick={() => onDecision(review, true)}
            >
              <FaCheck aria-hidden="true" />
            </button>
            <button
              type="button"
              className="admin-reviews-button"
              aria-label={t("rejectAction")}
              title={t("rejectAction")}
              disabled={processingIds.has(review.id)}
              onClick={() => onDecision(review, false)}
            >
              <FaXmark aria-hidden="true" />
            </button>
          </div>
        ) : (
          <button
            key="delete"
            type="button"
            className="admin-reviews-button"
            aria-label={t("deleteAction")}
            title={t("deleteAction")}
            onClick={() => onDelete(review)}
          >
            <FaTrashCan aria-hidden="true" />
          </button>
        ),
      ])}
    />
  );
};

export default AdminReviewsTable;
