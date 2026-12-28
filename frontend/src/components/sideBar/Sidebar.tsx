import Brand from "../brand/Brand";
import CustomButton from "../customButton/CustomButton";
import LanguageSelector from "../languageSelector/LanguageSelector";
import { clearToken } from "../../services/api";
import { NavLink, useNavigate } from "react-router-dom";
import {
  MdCalendarMonth,
  MdLibraryBooks,
  MdOutlineDashboard,
  MdPeople,
  MdRateReview,
} from "react-icons/md";
import { useTranslation } from "react-i18next";
import "./sidebar.css";

const Sidebar = () => {
  const navigate = useNavigate();
  const { t } = useTranslation("sidebar");
  const navigationItems = [
    {
      to: "/dashboard",
      label: t("dashboard"),
      icon: <MdOutlineDashboard aria-hidden="true" />,
      end: true,
    },
    {
      to: "/dashboard/events",
      label: t("events"),
      icon: <MdCalendarMonth aria-hidden="true" />,
    },
    {
      to: "/dashboard/catalog",
      label: t("catalog"),
      icon: <MdLibraryBooks aria-hidden="true" />,
    },
    {
      to: "/dashboard/community",
      label: t("community"),
      icon: <MdPeople aria-hidden="true" />,
    },
    {
      to: "/dashboard/reviews",
      label: t("reviews"),
      icon: <MdRateReview aria-hidden="true" />,
    },
  ];

  const handleLogout = () => {
    clearToken();
    navigate("/login");
  };

  return (
    <aside className="sidebar">
      <Brand />
      <div className="sidebar-container">
        <nav className="sidebar-nav" aria-label={t("adminNavigation")}>
          <ul className="sidebar-list">
            {navigationItems.map(({ to, label, icon, end }) => (
              <li className="sidebar-item" key={to}>
                <NavLink
                  to={to}
                  end={end}
                  className={({ isActive }) =>
                    `sidebar-item-link${isActive ? " sidebar-item-link--active" : ""}`
                  }
                >
                  {icon}
                  {label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <div className="sidebar-footer">
          <CustomButton type="button" onClick={handleLogout}>
            {t("logout")}
          </CustomButton>
          <div className="sidebar-user">{t("admin")}</div>
          <div className="sidebar-language">
            <LanguageSelector />
          </div>
        </div>
      </div>
    </aside>
  );
};

export default Sidebar;
