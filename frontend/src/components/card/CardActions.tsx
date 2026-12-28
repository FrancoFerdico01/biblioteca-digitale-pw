import { FaRegBookmark } from "react-icons/fa";
import { PiBookmarksBold } from "react-icons/pi";
import { TbPointFilled } from "react-icons/tb";
import { EventBookingState } from "../../types/eventBookingState";
import { LoanState } from "../../types/loanState";
import type { CardActionsProps } from "../../types/interface";

const CardActions = ({
  btnTextCard,
  btnState,
  btnDisabled,
  onBtnClick,
  secondBtnTextCard,
  secondBtnState,
  secondBtnDisabled,
  onSecondBtnClick,
}: CardActionsProps) => (
  <>
    {btnTextCard && (
      // Prenotazioni e prestiti rimangono bloccati negli stati diversi da Available
      <button
        className={`card-booking-button card-booking-button--${btnState}`}
        onClick={onBtnClick}
        disabled={btnDisabled || btnState !== EventBookingState.Available}
      >
        <PiBookmarksBold size={14} />
        {btnTextCard}
      </button>
    )}
    {secondBtnTextCard && (
      <div className="card-booking-availability-container">
        <div
          className={`card-booking-availability card-booking-availability--${secondBtnState}`}
        >
          <TbPointFilled size={14} />
          {secondBtnTextCard}
        </div>
        <button
          className="card-booking-availability-button"
          title={secondBtnTextCard}
          onClick={onSecondBtnClick}
          disabled={secondBtnDisabled || secondBtnState !== LoanState.Available}
        >
          <FaRegBookmark size={14} />
        </button>
      </div>
    )}
  </>
);

export default CardActions;
