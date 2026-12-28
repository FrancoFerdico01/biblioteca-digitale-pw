import { MdAccessTime, MdOutlineEmail, MdOutlineMessage } from "react-icons/md";
import { FiPhone } from "react-icons/fi";
import {
  FaFacebook,
  FaInstagram,
  FaLocationDot,
  FaTwitter,
} from "react-icons/fa6";
import { TbWorld } from "react-icons/tb";
import { useTranslation } from "react-i18next";

const FooterInfo = () => {
  const { t } = useTranslation("footer");

  return (
    <div className="footer-container">
      <div className="footer-content">
        <div className="footer-opening-title">
          <MdAccessTime className="footer-opening-icon" aria-hidden="true" />
          <h3>{t("openingHours")}</h3>
        </div>
        <ul className="footer-ul-opening">
          <li className="footer-li-opening">
            <span className="footer-opening-day">{t("weekdays")}</span>
            <span className="footer-opening-hour">09:00 - 18:00</span>
          </li>
          <li className="footer-li-opening">
            <span className="footer-opening-day">{t("saturday")}</span>
            <span className="footer-opening-hour">09:00 - 13:00</span>
          </li>
          <li className="footer-li-opening">
            <span className="footer-opening-day">{t("sunday")}</span>
            <span className="footer-opening-hour">{t("closed")}</span>
          </li>
        </ul>
      </div>

      <div className="footer-content">
        <div className="footer-contacts-title">
          <FiPhone className="footer-contacts-icon" aria-hidden="true" />
          <h3>{t("contacts")}</h3>
        </div>
        <ul className="footer-ul-contacts">
          <li className="footer-li-contacts">
            <FaLocationDot aria-hidden="true" /> Piazza dell'Ateneo Civico 4, (PA)
          </li>
          <li className="footer-li-contacts">
            <MdOutlineEmail aria-hidden="true" /> info@bibliotecadigitale.it
          </li>
          <li className="footer-li-contacts">
            <MdOutlineMessage aria-hidden="true" />
            {t("assistance")}
          </li>
        </ul>
      </div>

      <div className="footer-content">
        <div className="footer-social-title">
          <TbWorld className="footer-social-icon" aria-hidden="true" />
          <h3>{t("social")}</h3>
        </div>
        <ul className="footer-ul-social">
          <li className="footer-li-social">
            <a
              href="https://www.facebook.com"
              target="_blank"
              rel="noopener noreferrer"
              className="footer-li-social-a"
            >
              <FaFacebook aria-hidden="true" /> Facebook
            </a>
          </li>
          <li className="footer-li-social">
            <a
              href="https://www.twitter.com"
              target="_blank"
              rel="noopener noreferrer"
              className="footer-li-social-a"
            >
              <FaTwitter aria-hidden="true" /> Twitter
            </a>
          </li>
          <li className="footer-li-social">
            <a
              href="https://www.instagram.com"
              target="_blank"
              rel="noopener noreferrer"
              className="footer-li-social-a"
            >
              <FaInstagram aria-hidden="true" /> Instagram
            </a>
          </li>
        </ul>
      </div>
    </div>
  );
};

export default FooterInfo;
