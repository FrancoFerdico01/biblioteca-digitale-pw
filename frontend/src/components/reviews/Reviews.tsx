import { useTranslation } from "react-i18next";
import { FaRegStar, FaStar } from "react-icons/fa6";
import type { ReviewsProps } from "../../types/interface";
import "./reviews.css";

const MAX_RATING = 5;

const Reviews = ({ reviews }: ReviewsProps) => {
  const { t, i18n } = useTranslation("reviews");
  const dateLocale = i18n.resolvedLanguage === "en" ? "en-GB" : "it-IT";

  return (
    <section id="reviews" className="reviews">
      <span className="reviews-subtitle">{t("subtitle")}</span>
      <h2 className="reviews-title">{t("title")}</h2>
      <p className="reviews-description">{t("description")}</p>

      {reviews.length === 0 ? (
        <p className="reviews-empty">{t("empty")}</p>
      ) : (
        <ul className="reviews-list">
          {reviews.map((review) => (
            <li key={review.id} className="reviews-card">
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
              <p className="reviews-comment">{review.comment}</p>
              <div className="reviews-meta">
                <span className="reviews-author">{review.author}</span>
                <span className="reviews-subject">
                  {review.subject ?? t("siteFeedback")}
                </span>
                <time dateTime={review.created_at}>
                  {new Date(review.created_at).toLocaleDateString(dateLocale)}
                </time>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};

export default Reviews;
