import CardMedia from "./CardMedia";
import CardMeta from "./CardMeta";
import CardActions from "./CardActions";
import type { CardProps } from "../../types/interface";
import { LoanState } from "../../types/loanState";
import { EventBookingState } from "../../types/eventBookingState";
import "./card.css";

const Card = ({
  image,
  duration,
  title,
  description,
  available_places,
  available_books,
  location,
  date,
  btnTextCard,
  btnState = EventBookingState.Available,
  btnDisabled,
  onBtnClick,
  secondBtnTextCard,
  secondBtnState = LoanState.Available,
  secondBtnDisabled,
  onSecondBtnClick,
  onDelete,
}: CardProps) => {
  return (
    <article className="card">
      <CardMedia
        image={image}
        duration={duration}
        title={title}
        onDelete={onDelete}
      />
      <div className="card-content">
        <h2>{title}</h2>
        <p>{description}</p>
        <CardMeta
          available_places={available_places}
          available_books={available_books}
          location={location}
          date={date}
        />
        <CardActions
          btnTextCard={btnTextCard}
          btnState={btnState}
          btnDisabled={btnDisabled}
          onBtnClick={onBtnClick}
          secondBtnTextCard={secondBtnTextCard}
          secondBtnState={secondBtnState}
          secondBtnDisabled={secondBtnDisabled}
          onSecondBtnClick={onSecondBtnClick}
        />
      </div>
    </article>
  );
};

export default Card;
