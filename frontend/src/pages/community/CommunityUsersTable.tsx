import InfoTable from "../../components/infoTable/InfoTable";
import { FaTrashCan } from "react-icons/fa6";
import { useTranslation } from "react-i18next";
import type { User } from "../../services/api";
import type { CommunityUsersTableProps } from "../../types/interface";

const INACTIVE_AFTER_MS = 30 * 24 * 60 * 60 * 1000;

// Se l'utente non ha mai effettuato l'accesso, si considera la data di registrazione.
const isActive = (user: User) =>
  Date.now() - new Date(user.last_login ?? user.created_at).getTime() <= INACTIVE_AFTER_MS;

const CommunityUsersTable = ({ users, totalUsers, onDelete }: CommunityUsersTableProps) => {
  const { t, i18n } = useTranslation("community");
  const dateLocale = i18n.resolvedLanguage === "en" ? "en-GB" : "it-IT";

  return (
    <>
      <InfoTable
        caption={t("users", { number: totalUsers })}
        headers={[t("id"), t("name"), t("email"), t("phone"), t("registeredSince"), t("status"), t("actions")]}
        rows={users.map((user, index) => {
          const name = `${user.first_name} ${user.last_name}`;
          const active = isActive(user);
          return [
            index + 1,
            name,
            user.email,
            user.phone ?? "-",
            new Date(user.created_at).toLocaleDateString(dateLocale),
            <span className={`community-status ${active ? "community-status--active" : "community-status--inactive"}`}>
              <span className="community-status-dot" aria-hidden="true" />
              {t(active ? "active" : "inactive")}
            </span>,
            <button
              type="button"
              className="community-delete-button"
              aria-label={t("deleteAction", { name })}
              title={t("deleteAction", { name })}
              onClick={() => onDelete(user)}
            >
              <FaTrashCan aria-hidden="true" />
            </button>,
          ];
        })}
      />
      {users.length === 0 && <p role="status">{t("noResults")}</p>}
    </>
  );
};

export default CommunityUsersTable;
