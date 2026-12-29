import { useId, useState } from "react";
import CustomButton from "../customButton/CustomButton";
import useModalAccessibility from "../modal/useModalAccessibility";
import type { ReviewModalProps } from "../../types/interface";
import { FaRegStar, FaStar } from "react-icons/fa6";
import { useTranslation } from "react-i18next";
import "./reviewModal.css";

const MAX_RATING = 5;
const MAX_COMMENT_LENGTH = 1000;

const ReviewModal = ({
  title,
  subject,
  initialRating = 0,
  initialComment = "",
  submitting,
  onClose,
  onSubmit,
}: ReviewModalProps) => {
  const { t } = useTranslation("activities");
  const { t: tCommon } = useTranslation("common");
  const subjectId = useId();
  const { dialogId, dialogRef } = useModalAccessibility(() => {
    if (!submitting) onClose();
  });
  const [rating, setRating] = useState(initialRating);
  const [comment, setComment] = useState(initialComment);
  const [error, setError] = useState("");
  const [errorField, setErrorField] = useState<"rating" | "comment" | null>(
    null,
  );

  const handleSubmit = () => {
    if (submitting) return;
    if (rating === 0) {
      setError(t("reviewRatingRequired"));
      setErrorField("rating");
      return;
    }
    if (comment.trim() === "") {
      setError(t("reviewCommentRequired"));
      setErrorField("comment");
      return;
    }
    if (Array.from(comment).length > MAX_COMMENT_LENGTH) {
      setError(tCommon("characterLimitError", { max: MAX_COMMENT_LENGTH }));
      setErrorField("comment");
      return;
    }
    setError("");
    setErrorField(null);
    onSubmit(rating, comment.trim());
  };

  return (
    <div className="modal" onClick={() => !submitting && onClose()}>
      <div
        ref={dialogRef}
        className="modal-content review-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby={dialogId}
        aria-describedby={subjectId}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-text">
          <h2 id={dialogId}>{title}</h2>
          <p id={subjectId}>{subject}</p>
        </div>
        <div
          className="review-modal-rating"
          role="group"
          aria-label={t("reviewRatingLabel")}
          aria-invalid={errorField === "rating" ? true : undefined}
          aria-describedby={
            errorField === "rating" ? `${dialogId}-error` : undefined
          }
        >
          {Array.from({ length: MAX_RATING }, (_, index) => {
            const value = index + 1;
            const filled = value <= rating;
            return (
              <button
                key={value}
                type="button"
                className="review-modal-star"
                aria-label={t("reviewStarLabel", { count: value })}
                aria-pressed={rating === value}
                onClick={() => {
                  setRating(value);
                  setError("");
                  setErrorField(null);
                }}
              >
                {filled ? (
                  <FaStar aria-hidden="true" />
                ) : (
                  <FaRegStar aria-hidden="true" />
                )}
              </button>
            );
          })}
        </div>
        <label className="review-modal-label">
          {t("reviewCommentLabel")}
          <textarea
            className="review-modal-textarea"
            value={comment}
            rows={4}
            aria-invalid={errorField === "comment" ? true : undefined}
            aria-describedby={`${dialogId}-count${errorField === "comment" ? ` ${dialogId}-error` : ""}`}
            onChange={(e) => {
              setComment(e.target.value);
              setError("");
              setErrorField(null);
            }}
          />
          <span id={`${dialogId}-count`} className="review-modal-count">
            {tCommon("characterCount", {
              current: Array.from(comment).length,
              max: MAX_COMMENT_LENGTH,
            })}
          </span>
        </label>
        {error && (
          <p
            id={`${dialogId}-error`}
            className="review-modal-error"
            role="alert"
          >
            {error}
          </p>
        )}
        <div className="modal-confirm-actions">
          <CustomButton type="button" onClick={onClose} disabled={submitting}>
            {t("reviewCancel")}
          </CustomButton>
          <CustomButton
            type="button"
            onClick={handleSubmit}
            disabled={submitting}
          >
            {t("reviewSave")}
          </CustomButton>
        </div>
      </div>
    </div>
  );
};

export default ReviewModal;
