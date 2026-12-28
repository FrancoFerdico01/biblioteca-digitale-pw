import AdminLoginForm from "./AdminLoginForm";
import Brand from "../brand/Brand";
import CustomButton from "../customButton/CustomButton";
import { Link } from "react-router-dom";
import { useNavigate } from "react-router-dom";
import type { ModalProps } from "../../types/interface";
import useModalAccessibility from "./useModalAccessibility";
import { useTranslation } from "react-i18next";
import "./modal.css";

const Modal = ({
  onClose,
  title,
  paragraph,
  adminLogin = false,
  actionLabel,
  actionTo,
  details,
  onConfirm,
  confirmLabel,
  confirmDisabled,
}: ModalProps) => {
  const { t } = useTranslation("modal");
  const navigate = useNavigate();
  const { dialogId, dialogRef } = useModalAccessibility(onClose);

  return (
    <div className="modal" onClick={onClose}>
      <div
        ref={dialogRef}
        className="modal-content"
        role="dialog"
        aria-modal="true"
        aria-labelledby={dialogId}
        tabIndex={-1}
        onClick={(event) => event.stopPropagation()}
      >
        <Brand />
        <div className="modal-text">
          <h2 id={dialogId}>{title}</h2>
          <p>{paragraph}</p>
          {details}
        </div>
        <div
          className={`modal-actions${adminLogin ? " modal-actions--admin" : ""}`}
        >
          {adminLogin ? (
            <AdminLoginForm />
          ) : actionTo || onConfirm ? null : (
            <div className="modal-links">
              <Link to="/login" onClick={onClose}>
                {t("login")}
              </Link>
              <Link to="/register" onClick={onClose}>
                {t("register")}
              </Link>
            </div>
          )}
          {onConfirm ? (
            <div className="modal-confirm-actions">
              <CustomButton type="button" onClick={onClose}>
                {t("cancel")}
              </CustomButton>
              <CustomButton
                type="button"
                onClick={onConfirm}
                disabled={confirmDisabled}
              >
                {confirmLabel}
              </CustomButton>
            </div>
          ) : adminLogin ? null : actionTo ? (
            <CustomButton onClick={() => navigate(actionTo)}>
              {actionLabel}
            </CustomButton>
          ) : (
            <CustomButton onClick={onClose}>{t("close")}</CustomButton>
          )}
        </div>
      </div>
    </div>
  );
};

export default Modal;
