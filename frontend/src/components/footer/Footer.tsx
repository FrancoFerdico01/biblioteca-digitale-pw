import { useState } from "react";
import FooterInfo from "./FooterInfo";
import CustomButton from "../customButton/CustomButton";
import Modal from "../modal/Modal";
import { FaBookOpenReader } from "react-icons/fa6";
import { RiGitRepositoryPrivateLine } from "react-icons/ri";
import { useTranslation } from "react-i18next";
import "./footer.css";

const Footer = () => {
  const [openModal, setOpenModal] = useState(false);
  const { t } = useTranslation("footer");
  return (
    <footer className="footer">
      <FooterInfo />
      <div className="footer-bottom">
        <div className="footer-brand">
          <FaBookOpenReader className="footer-brand-icon" />
          <span className="footer-brand-title">BiblioHub</span>
        </div>
        <span className="footer-brand-description">{t("description")}</span>
        <p className="footer-bottom-text">{t("copyright")}</p>
        <CustomButton onClick={() => setOpenModal(true)}>
          <RiGitRepositoryPrivateLine /> {t("reservedArea")}
        </CustomButton>
      </div>
      {openModal && (
        <Modal
          title={t("reservedArea")}
          paragraph={t("adminOnly")}
          adminLogin
          onClose={() => setOpenModal(false)}
        />
      )}
    </footer>
  );
};

export default Footer;
