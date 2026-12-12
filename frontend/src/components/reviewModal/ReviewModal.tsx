import { useState } from "react";
import { FaRegStar, FaStar } from "react-icons/fa6";
import { useTranslation } from "react-i18next";
import CustomButton from "../customButton/CustomButton";
import "./reviewModal.css";

const MAX_RATING = 5;
const MAX_COMMENT_LENGTH = 1000;

interface ReviewModalProps {
  title: string;
  subject: string;
  initialRating?: number;
  initialComment?: string;
  submitting: boolean;
  onClose: () => void;
  onSubmit: (rating: number, comment: string) => void;
}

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
  const [rating, setRating] = useState(initialRating);
  const [comment, setComment] = useState(initialComment);
  const [error, setError] = useState("");

  const handleSubmit = () => {
    if (rating === 0) {
      setError(t("reviewRatingRequired"));
      return;
    }
    if (comment.trim() === "") {
      setError(t("reviewCommentRequired"));
      return;
    }
    setError("");
    onSubmit(rating, comment.trim());
  };

  return (
    <div className="modal" onClick={() => !submitting && onClose()}>
      <div className="modal-content review-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-text">
          <h2>{title}</h2>
          <p>{subject}</p>
        </div>
        <div className="review-modal-rating" role="group" aria-label={t("reviewRatingLabel")}>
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
                onClick={() => setRating(value)}
              >
                {filled ? <FaStar aria-hidden="true" /> : <FaRegStar aria-hidden="true" />}
              </button>
            );
          })}
        </div>
        <label className="review-modal-label">
          {t("reviewCommentLabel")}
          <textarea
            className="review-modal-textarea"
            value={comment}
            maxLength={MAX_COMMENT_LENGTH}
            rows={4}
            onChange={(e) => setComment(e.target.value)}
          />
        </label>
        {error && <p className="review-modal-error">{error}</p>}
        <div className="modal-confirm-actions">
          <CustomButton type="button" onClick={onClose} disabled={submitting}>
            {t("reviewCancel")}
          </CustomButton>
          <CustomButton type="button" onClick={handleSubmit} disabled={submitting}>
            {t("reviewSave")}
          </CustomButton>
        </div>
      </div>
    </div>
  );
};

export default ReviewModal;
