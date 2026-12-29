import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { FaRegStar, FaStar } from "react-icons/fa6";
import type { ReviewItem } from "../../types/interface";

const MAX_RATING = 5;

const ReviewCard = ({ review }: { review: ReviewItem }) => {
  const { t, i18n } = useTranslation("reviews");
  const dateLocale = i18n.resolvedLanguage === "en" ? "en-GB" : "it-IT";
  const commentRef = useRef<HTMLParagraphElement>(null);
  const [overflowing, setOverflowing] = useState(false);
  const [canScrollDown, setCanScrollDown] = useState(false);

  const updateScrollState = useCallback(() => {
    const comment = commentRef.current;
    if (!comment) return;
    const hasOverflow = comment.scrollHeight > comment.clientHeight;
    setOverflowing(hasOverflow);
    setCanScrollDown(
      hasOverflow && comment.scrollTop + comment.clientHeight < comment.scrollHeight - 1,
    );
  }, []);

  useEffect(() => {
    const comment = commentRef.current;
    if (!comment) return;
    const observer = new ResizeObserver(updateScrollState);
    observer.observe(comment);
    updateScrollState();
    return () => observer.disconnect();
  }, [review.comment, updateScrollState]);

  return (
    <li className="reviews-card">
      <div
        className="reviews-stars"
        role="img"
        aria-label={t("ratingLabel", { count: review.rating })}
      >
        {Array.from({ length: MAX_RATING }, (_, index) =>
          index < review.rating ? (
            <FaStar key={index} aria-hidden="true" />
          ) : (
            <FaRegStar key={index} aria-hidden="true" />
          ),
        )}
      </div>
      <div className={`reviews-comment-container${canScrollDown ? " has-fade" : ""}`}>
        <p
          ref={commentRef}
          className="reviews-comment"
          role={overflowing ? "region" : undefined}
          tabIndex={overflowing ? 0 : undefined}
          aria-label={overflowing ? t("scrollReview", { author: review.author }) : undefined}
          onScroll={updateScrollState}
        >
          {review.comment}
        </p>
      </div>
      <div className="reviews-meta">
        <span className="reviews-author" title={review.author}>{review.author}</span>
        <span className="reviews-subject" title={review.subject ?? t("siteFeedback")}>
          {review.subject ?? t("siteFeedback")}
        </span>
        <time dateTime={review.created_at}>
          {new Date(review.created_at).toLocaleDateString(dateLocale)}
        </time>
      </div>
    </li>
  );
};

export default ReviewCard;
