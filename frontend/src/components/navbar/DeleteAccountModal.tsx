import { useEffect, useRef, useState } from "react";
import Modal from "../modal/Modal";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { deleteMyAccount, getMyLoans, logout } from "../../services/api";
import { getErrorMessage } from "../../i18n/errorMessage";
import type { DeleteAccountModalProps } from "../../types/interface";
import type { DeleteAccountStatus } from "../../types/types";

const DeleteAccountModal = ({ onClose }: DeleteAccountModalProps) => {
  const { t } = useTranslation("navbar");
  const navigate = useNavigate();
  const [status, setStatus] = useState<DeleteAccountStatus>("checking");
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const deletingRef = useRef(false);

  // Il controllo è ripetuto dal server: qui serve solo a evitare una conferma inutile
  useEffect(() => {
    let active = true;
    getMyLoans()
      .then((loans) => {
        if (!active) return;
        const hasActiveLoan = loans.some((loan) => loan.returned_at === null);
        // Annullato dall'utente ma non ancora confermato dall'admin
        const hasPendingReceipt = loans.some(
          (loan) => loan.cancelled_at !== null && loan.received_at === null,
        );
        if (hasActiveLoan) setStatus("blocked");
        else if (hasPendingReceipt) setStatus("pendingReceipt");
        else setStatus("ready");
      })
      .catch(() => {
        if (active) setStatus("ready");
      });
    return () => {
      active = false;
    };
  }, []);

  const handleDelete = async () => {
    if (deletingRef.current) return;
    deletingRef.current = true;
    setDeleting(true);
    setError(null);
    try {
      await deleteMyAccount();
      logout();
      window.location.assign("/");
    } catch (err) {
      deletingRef.current = false;
      setDeleting(false);
      setError(err instanceof Error ? getErrorMessage(err) : null);
    }
  };

  if (status === "pendingReceipt") {
    return (
      <Modal
        onClose={onClose}
        title={t("deleteAccountBlockedTitle")}
        paragraph={t("deleteAccountPendingReceiptDescription")}
        onConfirm={onClose}
        confirmLabel={t("deleteAccountPendingReceiptOk")}
      />
    );
  }

  if (status === "blocked") {
    return (
      <Modal
        onClose={onClose}
        title={t("deleteAccountBlockedTitle")}
        paragraph={t("deleteAccountBlockedDescription")}
        onConfirm={() => {
          onClose();
          navigate("/activities");
        }}
        confirmLabel={t("deleteAccountGoToActivities")}
      />
    );
  }

  return (
    <Modal
      onClose={() => {
        if (!deleting) onClose();
      }}
      title={t("deleteAccountTitle")}
      paragraph={
        status === "checking"
          ? t("deleteAccountChecking")
          : t("deleteAccountDescription")
      }
      details={error ? <p role="alert">{error}</p> : undefined}
      onConfirm={handleDelete}
      confirmLabel={t("deleteAccountConfirm")}
      confirmDisabled={status === "checking" || deleting}
    />
  );
};

export default DeleteAccountModal;
