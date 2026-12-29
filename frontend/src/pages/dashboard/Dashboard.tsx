import Wrapper from "../../components/wrapper/Wrapper";
import StatTile from "../../components/statTile/StatTile";
import Loader from "../../components/loader/Loader";
import CustomButton from "../../components/customButton/CustomButton";
import ActionAdmin from "../../components/actionAdmin/ActionAdmin";
import InfoTable from "../../components/infoTable/InfoTable";
import {
  getActiveBookings,
  getActiveLoans,
  getApprovedReviews,
  getBooks,
  getBookingsCount,
  getEvents,
  getLoansToReturn,
  getPendingReviews,
  getUsers,
} from "../../services/api";
import { FaBook, FaBookOpen, FaCalendarAlt } from "react-icons/fa";
import { PiBookmarksBold } from "react-icons/pi";
import { MdOutlineTableChart, MdPeople, MdAssignmentReturn } from "react-icons/md";
import { ImStatsBars } from "react-icons/im";
import { IoIosFlash } from "react-icons/io";
import { useCallback, useEffect, useState } from "react";
import { MdRateReview, MdPendingActions } from "react-icons/md";
import { useTranslation } from "react-i18next";
import { getErrorMessage } from "../../i18n/errorMessage";
import type { DashboardData } from "../../types/types";
import "./dashboard.css";

const formatDate = (value: string, locale: string) =>
  new Date(
    value.length === 10 ? `${value}T00:00:00` : value,
  ).toLocaleDateString(locale);

const EMPTY_DASHBOARD_DATA: DashboardData = {
  userCount: 0,
  eventCount: 0,
  bookingCount: 0,
  bookCount: 0,
  activeBookings: [],
  activeLoans: [],
  approvedReviewCount: 0,
  pendingReviewCount: 0,
  loansToReturnCount: 0,
};

const Dashboard = () => {
  const { t, i18n } = useTranslation("dashboard");
  const dateLocale = i18n.resolvedLanguage === "en" ? "en-GB" : "it-IT";
  const [data, setData] = useState(EMPTY_DASHBOARD_DATA);
  const [loading, setLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const refreshDashboard = useCallback(() => {
    setError(null);
    setRefreshKey((key) => key + 1);
  }, []);
  const retryDashboard = useCallback(() => {
    setLoading(true);
    refreshDashboard();
  }, [refreshDashboard]);
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  useEffect(() => {
    let active = true;

    Promise.all([
      getActiveBookings(),
      getActiveLoans(),
      getApprovedReviews(),
      getBooks(),
      getBookingsCount(),
      getEvents(),
      getLoansToReturn(),
      getPendingReviews(),
      getUsers(),
    ])
      .then(
        ([
          activeBookings,
          activeLoans,
          approvedReviews,
          books,
          bookings,
          events,
          loansToReturn,
          pendingReviews,
          users,
        ]) => {
          if (!active) return;
          setData({
            activeBookings,
            activeLoans,
            approvedReviewCount: approvedReviews.length,
            bookCount: books.length,
            bookingCount: bookings.total,
            eventCount: events.length,
            loansToReturnCount: loansToReturn.length,
            pendingReviewCount: pendingReviews.length,
            userCount: users.length,
          });
          setHasLoaded(true);
        },
      )
      .catch((err: unknown) => {
        if (active)
          setError(err instanceof Error ? err : new Error(String(err)));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [refreshKey]);

  if (loading && !hasLoaded) {
    return (
      <div className="dashboard">
        <h1 className="dashboard-user">{t("greeting")}</h1>
        <Loader label={t("loading")} />
      </div>
    );
  }

  if (error && !hasLoaded) {
    return (
      <div className="dashboard">
        <h1 className="dashboard-user">{t("greeting")}</h1>
        <div className="dashboard-error">
          <p role="alert">
            {t("loadError", { error: getErrorMessage(error) })}
          </p>
          <CustomButton type="button" onClick={retryDashboard}>
            {t("retry")}
          </CustomButton>
        </div>
      </div>
    );
  }

  const statItems = [
    {
      id: 1,
      title: t("loanedBooks"),
      value: data.activeLoans.length,
      description: t("loanedBooksDescription", {
        number: data.activeLoans.length,
      }),
      icon: <FaBook />,
    },
    {
      id: 2,
      title: t("catalogBooks"),
      value: data.bookCount,
      description: t("catalogBooksDescription", { number: data.bookCount }),
      icon: <FaBookOpen />,
    },
    {
      id: 3,
      title: t("bookings"),
      value: data.bookingCount,
      description: t("bookingsDescription", { number: data.bookingCount }),
      icon: <PiBookmarksBold />,
    },
    {
      id: 4,
      title: t("registeredUsers"),
      value: data.userCount,
      description: t("registeredUsersDescription", { number: data.userCount }),
      icon: <MdPeople />,
    },
    {
      id: 5,
      title: t("scheduledEvents"),
      value: data.eventCount,
      description: t("scheduledEventsDescription", { number: data.eventCount }),
      icon: <FaCalendarAlt />,
    },
    {
      id: 6,
      title: t("approvedReviews"),
      value: data.approvedReviewCount,
      description: t("approvedReviewsDescription", {
        number: data.approvedReviewCount,
      }),
      icon: <MdRateReview />,
    },
    {
      id: 7,
      title: t("pendingReviews"),
      value: data.pendingReviewCount,
      description: t("pendingReviewsDescription", {
        number: data.pendingReviewCount,
      }),
      icon: <MdPendingActions />,
    },
    {
      id: 8,
      title: t("loansToReturn"),
      value: data.loansToReturnCount,
      description: t("loansToReturnDescription", {
        number: data.loansToReturnCount,
      }),
      icon: <MdAssignmentReturn />,
    },
  ];

  return (
    <div className="dashboard">
      <h1 className="dashboard-user">{t("greeting")}</h1>
      {error && (
        <div className="dashboard-error">
          <p role="alert">
            {t("loadError", { error: getErrorMessage(error) })}
          </p>
          <CustomButton type="button" onClick={retryDashboard}>
            {t("retry")}
          </CustomButton>
        </div>
      )}
      <div className="dashboard-section">
        <div className="dashboard-section-header">
          <div className="dashboard-section-title">
            <span className="dashboard-section-icon">
              <ImStatsBars size={24} />
            </span>
            <h2>{t("overview")}</h2>
          </div>
          <p className="dashboard-section-description">
            {t("overviewDescription")}
          </p>
        </div>

        <div className="dashboard-wrapper">
          <Wrapper
            items={statItems}
            renderItem={(item) => (
              <StatTile
                key={item.id}
                title={item.title}
                value={item.value}
                description={item.description}
                icon={item.icon}
              />
            )}
          />
        </div>
      </div>
      <div className="dashboard-section">
        <div className="dashboard-section-header">
          <div className="dashboard-section-title">
            <span className="dashboard-section-icon">
              <IoIosFlash size={24} />
            </span>
            <h2>{t("quickActions")}</h2>
          </div>
          <p className="dashboard-section-description">
            {t("quickActionsDescription")}
          </p>
        </div>

        <div className="dashboard-actions">
          <ActionAdmin
            kind="event"
            title={t("events:publishTitle")}
            subtitle={t("events:publishDescription")}
            onPublished={refreshDashboard}
          />
          <ActionAdmin
            kind="book"
            title={t("catalog:publishTitle")}
            subtitle={t("catalog:publishDescription")}
            onPublished={refreshDashboard}
          />
        </div>
      </div>
      <div className="dashboard-section">
        <div className="dashboard-section-header">
          <div className="dashboard-section-title">
            <span className="dashboard-section-icon">
              <MdOutlineTableChart size={24} />
            </span>
            <h2>{t("operations")}</h2>
          </div>
          <p className="dashboard-section-description">
            {t("operationsDescription")}
          </p>
        </div>

        <div className="dashboard-operations">
          <InfoTable
            caption={t("activeLoans")}
            headers={[
              t("title"),
              t("user"),
              t("loanDate"),
              t("dueDate"),
              t("status"),
            ]}
            rows={data.activeLoans.map((loan) => {
              const overdue = new Date(`${loan.due_date}T00:00:00`) < today;
              return [
                loan.book.title,
                `${loan.user.first_name} ${loan.user.last_name}`,
                formatDate(loan.start_date, dateLocale),
                formatDate(loan.due_date, dateLocale),
                <span
                  className={`dashboard-status-dot dashboard-status-dot--${overdue ? "overdue" : "onTime"}`}
                  role="img"
                  aria-label={overdue ? t("overdue") : t("inProgress")}
                  title={overdue ? t("overdue") : t("inProgress")}
                />,
              ];
            })}
          />
          <InfoTable
            caption={t("eventBookings")}
            headers={[
              t("user"),
              t("event"),
              t("date"),
              t("seats"),
              t("booked"),
            ]}
            rows={data.activeBookings.map((booking) => [
              `${booking.user.first_name} ${booking.user.last_name}`,
              booking.event.title,
              formatDate(booking.event.event_date, dateLocale),
              booking.seats,
              formatDate(booking.created_at, dateLocale),
            ])}
          />
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
