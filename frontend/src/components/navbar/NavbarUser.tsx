import { useEffect, useRef, useState } from "react";
import Modal from "../modal/Modal";
import DeleteAccountModal from "./DeleteAccountModal";
import { getMe, getToken, logout } from "../../services/api";
import { IoPerson } from "react-icons/io5";
import { useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";

const NavbarUser = () => {
  const [modalOpen, setModalOpen] = useState(false);
  const [deleteAccountOpen, setDeleteAccountOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [initials, setInitials] = useState<string | null>(null);
  const location = useLocation();
  const userRef = useRef<HTMLDivElement>(null);
  const isLoggedIn = getToken() !== null;
  const { t } = useTranslation("navbar");

  useEffect(() => {
    let active = true;
    if (getToken() === null) {
      setInitials(null);
      return () => {
        active = false;
      };
    }

    getMe()
      .then((user) => {
        if (active) {
          setInitials(
            `${user.first_name[0]}${user.last_name[0]}`.toUpperCase(),
          );
        }
      })
      .catch(() => {
        if (active) setInitials(null);
      });

    return () => {
      active = false;
    };
  }, [location.pathname]);

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!menuOpen) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (
        event.target instanceof Node &&
        !userRef.current?.contains(event.target)
      ) {
        setMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [menuOpen]);

  const handleUserClick = () => {
    if (isLoggedIn) setMenuOpen((open) => !open);
    else setModalOpen(true);
  };

  const handleLogout = () => {
    logout();
    window.location.assign("/");
  };

  const handleDeleteAccountClick = () => {
    setMenuOpen(false);
    setDeleteAccountOpen(true);
  };

  return (
    <>
      {modalOpen && (
        <Modal
          onClose={() => setModalOpen(false)}
          title={t("loginTitle")}
          paragraph={t("loginDescription")}
        />
      )}
      {deleteAccountOpen && (
        <DeleteAccountModal onClose={() => setDeleteAccountOpen(false)} />
      )}
      <div className="navbar-user" ref={userRef}>
        <button
          type="button"
          className="navbar-user-button"
          onClick={handleUserClick}
          aria-label={isLoggedIn ? t("accountMenu") : t("loginTitle")}
          aria-haspopup={isLoggedIn ? "menu" : undefined}
          aria-expanded={isLoggedIn ? menuOpen : undefined}
        >
          {initials ? (
            <span className="navbar-user-initials">{initials}</span>
          ) : (
            <IoPerson aria-hidden="true" />
          )}
        </button>
        {menuOpen && (
          <div className="navbar-user-menu" role="menu">
            <button
              type="button"
              className="navbar-user-menu-item"
              role="menuitem"
              onClick={handleLogout}
            >
              {t("common:logout")}
            </button>
            <button
              type="button"
              className="navbar-user-menu-item navbar-user-menu-item--danger"
              role="menuitem"
              onClick={handleDeleteAccountClick}
            >
              {t("deleteAccount")}
            </button>
          </div>
        )}
      </div>
    </>
  );
};

export default NavbarUser;
