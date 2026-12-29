import { useTranslation } from "react-i18next";
import type { ReviewsProps } from "../../types/interface";
import Wrapper from "../wrapper/Wrapper";
import ReviewCard from "./ReviewCard";
import "./reviews.css";

const Reviews = ({ reviews }: ReviewsProps) => {
  const { t } = useTranslation("reviews");

  return (
    <section id="reviews" className="reviews">
      <span className="reviews-subtitle">{t("subtitle")}</span>
      <h2 className="reviews-title">{t("title")}</h2>
      <p className="reviews-description">{t("description")}</p>

      {reviews.length === 0 ? (
        <p className="reviews-empty">{t("empty")}</p>
      ) : (
        <Wrapper
          asList
          items={reviews}
          renderItem={(review) => <ReviewCard key={review.id} review={review} />}
        />
      )}
    </section>
  );
};

export default Reviews;
