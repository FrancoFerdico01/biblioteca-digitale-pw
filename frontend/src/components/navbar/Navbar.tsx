import NavbarUser from "./NavbarUser";
import Brand from "../brand/Brand";
import LanguageSelector from "../languageSelector/LanguageSelector";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import "./navbar.css";

const Navbar = () => {
  const { t } = useTranslation("navbar");

  return (
    <nav className="navbar" aria-label={t("mainNavigation")}>
      <div className="navbar-container">
        <Brand />
        <div className="navbar-links">
          <Link to="/">{t("common:home")}</Link>
          <Link to="/#events">{t("eventsAndVisits")}</Link>
          <Link to="/#featured-books">{t("featuredBooks")}</Link>
          <Link to="/activities">{t("myActivities")}</Link>
        </div>
        <div className="navbar-actions">
          <LanguageSelector />
          <NavbarUser />
        </div>
      </div>
    </nav>
  );
};

export default Navbar;
