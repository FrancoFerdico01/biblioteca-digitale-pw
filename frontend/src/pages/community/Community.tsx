import { useCallback, useEffect, useRef, useState } from "react";
import Filter from "../../components/filter/Filter";
import Loader from "../../components/loader/Loader";
import Modal from "../../components/modal/Modal";
import Toast from "../../components/toast/Toast";
import { deleteUser, getUsers, type User } from "../../services/api";
import { FaUsers } from "react-icons/fa";
import { getErrorMessage } from "../../i18n/errorMessage";
import { useTranslation } from "react-i18next";
import type { CommunityToastState } from "../../types/types";
import CommunityUsersTable from "./CommunityUsersTable";
import "./community.css";

const Community = () => {
  const { t } = useTranslation("community");
  const [users, setUsers] = useState<User[]>([]);
  const [error, setError] = useState<Error | "unexpected" | null>(null);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<User | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [toast, setToast] = useState<CommunityToastState | null>(null);
  const mounted = useRef(false);
  const deletingRef = useRef(false);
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
    let active = true;
    mounted.current = true;
    getUsers()
      .then((result) => {
        if (active) setUsers(result);
      })
      .catch((err: unknown) => {
        if (active) setError(err instanceof Error ? err : "unexpected");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
      mounted.current = false;
    };
  }, []);

  const confirmDelete = async () => {
    if (!deleteTarget || deletingRef.current) return;
    const { id } = deleteTarget;
    deletingRef.current = true;
    setDeleting(true);
    try {
      await deleteUser(id);
      if (!mounted.current) return;
      setUsers((current) => current.filter((user) => user.id !== id));
      setToast({ id: Date.now(), type: "success", text: t("deleteSuccess") });
    } catch (err) {
      if (!mounted.current) return;
      setToast({
        id: Date.now(),
        type: "error",
        text: err instanceof Error ? getErrorMessage(err) : t("unexpectedError"),
      });
    } finally {
      deletingRef.current = false;
      if (mounted.current) {
        setDeleting(false);
        setDeleteTarget(null);
      }
    }
  };

  return (
    <div className="community">
      <h1 className="community-title">
        <span className="community-icon"><FaUsers aria-hidden="true" /></span>
        {t("title")}
      </h1>
      <p className="community-description">{t("description")}</p>
      <div>
        {loading && <Loader label={t("loading")} />}
        {error && (
          <p role="alert">
            {t("loadError", { error: error === "unexpected" ? t("unexpectedError") : getErrorMessage(error) })}
          </p>
        )}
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
            <CommunityUsersTable
              users={visibleUsers}
              totalUsers={users.length}
              onDelete={setDeleteTarget}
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
