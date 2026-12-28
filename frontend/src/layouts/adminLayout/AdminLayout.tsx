import { useEffect, useState } from "react";
import { Navigate, Outlet } from "react-router-dom";
import Sidebar from "../../components/sideBar/Sidebar";
import BottomLinks from "../../components/bottomLinks/BottomLinks";
import Loader from "../../components/loader/Loader";
import CustomButton from "../../components/customButton/CustomButton";
import { ApiError, clearToken, getMe, getToken } from "../../services/api";
import type { AccessStatus } from "../../types/types";
import {
  MdCalendarMonth,
  MdLibraryBooks,
  MdOutlineDashboard,
  MdPeople,
  MdRateReview,
} from "react-icons/md";
import { useTranslation } from "react-i18next";
import { getErrorMessage } from "../../i18n/errorMessage";
import "./adminLayout.css";

const AdminLayout = () => {
  const { t } = useTranslation("sidebar");
  const [status, setStatus] = useState<AccessStatus>("checking");
  const [error, setError] = useState<Error | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setStatus("checking");
    setError(null);

    if (!getToken()) {
      setStatus("not-logged");
      return () => {
        active = false;
      };
    }

    getMe()
      .then((user) => {
        if (active) setStatus(user.is_admin ? "admin" : "not-admin");
      })
      .catch((err: unknown) => {
        if (!active) return;
        if (err instanceof ApiError && err.status === 401) {
          clearToken();
          setStatus("not-logged");
          return;
        }
        setError(
          err instanceof Error ? err : new Error(t("accessCheckFailed")),
        );
        setStatus("error");
      });
    return () => {
      active = false;
    };
  }, [attempt, t]);

  if (status === "checking") return <Loader />;
  if (status === "not-logged") return <Navigate to="/login" replace />;
  if (status === "not-admin") return <Navigate to="/" replace />;
  if (status === "error") {
    return (
      <div className="admin-layout-error">
        <p role="alert">
          {error ? getErrorMessage(error) : t("accessCheckFailed")}
        </p>
        <CustomButton
          type="button"
          onClick={() => setAttempt((value) => value + 1)}
        >
          {t("retry")}
        </CustomButton>
      </div>
    );
  }

  return (
    <>
      <Sidebar />
      <main className="admin-layout-main">
        <Outlet />
      </main>
      <BottomLinks
        route_1="/dashboard"
        route_2="/dashboard/events"
        route_3="/dashboard/catalog"
        route_4="/dashboard/community"
        route_5="/dashboard/reviews"
        icon_1={<MdOutlineDashboard />}
        icon_2={<MdCalendarMonth />}
        icon_3={<MdLibraryBooks />}
        icon_4={<MdPeople />}
        icon_5={<MdRateReview />}
        label_1={t("dashboard")}
        label_2={t("events")}
        label_3={t("catalog")}
        label_4={t("community")}
        label_5={t("reviews")}
      />
    </>
  );
};

export default AdminLayout;
