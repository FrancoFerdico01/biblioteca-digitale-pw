import Filter from "../../components/filter/Filter";
import InfoTable from "../../components/infoTable/InfoTable";
import Loader from "../../components/loader/Loader";
import Modal from "../../components/modal/Modal";
import Toast from "../../components/toast/Toast";
import { FaUsers } from "react-icons/fa";
import { FaTrashCan } from "react-icons/fa6";
import { useCallback, useEffect, useState } from "react";
import { deleteUser, getUsers, type User } from "../../services/api";
import { getErrorMessage } from "../../i18n/errorMessage";
import { useTranslation } from "react-i18next";
import "./community.css";

// Un utente è inattivo se non accede da più di 30 giorni
const INACTIVE_AFTER_MS = 30 * 24 * 60 * 60 * 1000;

const isActive = (user: User) =>
  Date.now() - new Date(user.last_login ?? user.created_at).getTime() <= INACTIVE_AFTER_MS;

const Community = () => {
  const { t, i18n } = useTranslation("community");
  const dateLocale = i18n.resolvedLanguage === "en" ? "en-GB" : "it-IT";
  const [users, setUsers] = useState<User[]>([]);
  const [error, setError] = useState<Error | null>(null);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<User | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [toast, setToast] = useState<{ id: number; type: "success" | "error"; text: string } | null>(null);
  const closeToast = useCallback(() => setToast(null), []);

  const term = searchTerm.trim().toLowerCase();
  const terms = term === "" ? [] : term.split(/\s+/);
  const visibleUsers = users.filter((user) => {
    const fields = [user.first_name, user.last_name, user.email, user.phone ?? ""].map((field) =>
      field.toLowerCase(),
    );
    return terms.every((word) => fields.some((field) => field.includes(word)));
  });

  useEffect(() => {
    getUsers()
      .then(setUsers)
      .catch((err: Error) => setError(err))
      .finally(() => setLoading(false));
  }, []);

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    const { id } = deleteTarget;
    setDeleting(true);
    try {
      await deleteUser(id);
      setUsers((current) => current.filter((user) => user.id !== id));
      setToast({ id: Date.now(), type: "success", text: t("deleteSuccess") });
    } catch (err) {
      setToast({ id: Date.now(), type: "error", text: getErrorMessage(err as Error) });
    } finally {
      setDeleting(false);
      setDeleteTarget(null);
    }
  };

  return (
    <div className="community">
      <h1 className="community-title">
        <span className="community-icon"><FaUsers /></span>
        {t("title")}
        </h1>
      <p className="community-description">{t("description")}</p>
      <div>
        {loading && <Loader label={t("loading")} />}
        {error && <p>{t("loadError", { error: getErrorMessage(error) })}</p>}
        {!loading && !error && (
          <>
            <div className="community-search">
              <Filter onSearch={setSearchTerm} placeholder={t("searchPlaceholder")} />
            </div>
            <div className="community-legend">
              <span className="community-status community-status--active">
                <span className="community-status-dot" aria-hidden="true" />
                {t("activeLegend")}
              </span>
              <span className="community-status community-status--inactive">
                <span className="community-status-dot" aria-hidden="true" />
                {t("inactiveLegend")}
              </span>
            </div>
          <InfoTable
            caption={t("users", { number: users.length })}
            headers={[t("id"), t("name"), t("email"), t("phone"), t("registeredSince"), t("status"), t("actions")]}
            rows={visibleUsers.map((user, index) => {
              const name = `${user.first_name} ${user.last_name}`;
              const active = isActive(user);
              const statusLabel = active ? t("active") : t("inactive");
              return [
                index + 1,
                name,
                user.email,
                user.phone ?? "-",
                new Date(user.created_at).toLocaleDateString(dateLocale),
                <span className={`community-status ${active ? "community-status--active" : "community-status--inactive"}`}>
                  <span className="community-status-dot" aria-hidden="true" />
                  {statusLabel}
                </span>,
                <button
                  type="button"
                  className="community-delete-button"
                  aria-label={t("deleteAction", { name })}
                  title={t("deleteAction", { name })}
                  onClick={() => setDeleteTarget(user)}
                >
                  <FaTrashCan aria-hidden="true" />
                </button>,
              ];
            })}
          />
          </>
        )}
      </div>
      {deleteTarget && (
        <Modal
          onClose={() => !deleting && setDeleteTarget(null)}
          title={t("deleteTitle")}
          paragraph={t("deleteQuestion", { name: `${deleteTarget.first_name} ${deleteTarget.last_name}` })}
          onConfirm={confirmDelete}
          confirmLabel={t("confirmDelete")}
          confirmDisabled={deleting}
        />
      )}
      {toast && (
        <Toast
          key={toast.id}
          message={toast.text}
          type={toast.type}
          onClose={closeToast}
        />
      )}
    </div>
  );
};

export default Community;
