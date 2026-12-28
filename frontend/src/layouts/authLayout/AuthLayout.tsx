import Navbar from "../../components/navbar/Navbar";
import Footer from "../../components/footer/Footer";
import Brand from "../../components/brand/Brand";
import BottomLinks from "../../components/bottomLinks/BottomLinks";
import { BsBookmarkCheck } from "react-icons/bs";
import { MdCalendarMonth, MdLibraryBooks } from "react-icons/md";
import { IoMdHome } from "react-icons/io";
import { Outlet } from "react-router-dom";
import { useTranslation } from "react-i18next";
import "./authLayout.css";

const AuthLayout = () => {
  const { t } = useTranslation("authLayout");
  const { t: tNavbar } = useTranslation("navbar");
  return (
    <>
      <Navbar />
      <main className="auth-layout-main">
        <div className="auth-layout-container">
          <div className="auth-layout-sidebar">
            <div className="auth-layout-sidebar-content">
              <Brand />
              <h1 className="auth-layout-sidebar-title">{t("title")}</h1>
              <p className="auth-layout-sidebar-text">{t("description")}</p>
            </div>
          </div>
          <div className="auth-layout-content">
            <Outlet />
          </div>
        </div>
      </main>
      <Footer />
      <BottomLinks
        route_1="/"
        route_2="/#events"
        route_3="/#featured-books"
        route_4="/activities"
        icon_1={<IoMdHome aria-hidden="true" />}
        icon_2={<MdCalendarMonth aria-hidden="true" />}
        icon_3={<MdLibraryBooks aria-hidden="true" />}
        icon_4={<BsBookmarkCheck aria-hidden="true" />}
        label_1={tNavbar("common:home")}
        label_2={tNavbar("eventsAndVisits")}
        label_3={tNavbar("featuredBooks")}
        label_4={tNavbar("myActivities")}
      />
    </>
  );
};

export default AuthLayout;
