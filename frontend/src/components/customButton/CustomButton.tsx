import type { ButtonProps } from "../../types/interface";
import "./customButton.css";

const CustomButton = ({
  children,
  onClick,
  type = "submit",
  disabled,
}: ButtonProps) => {
  return (
    <button
      type={type}
      onClick={onClick}
      className="button"
      disabled={disabled}
    >
      {children}
    </button>
  );
};

export default CustomButton;
