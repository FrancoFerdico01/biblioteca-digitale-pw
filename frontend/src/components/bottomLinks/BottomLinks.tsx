import { Link, useLocation } from "react-router-dom";
import type { BottomLinksProps } from "../../types/interface";
import { buildBottomLinks } from "./bottomLinksUtils";
import "./bottomlinks.css";

const BottomLinks = (props: BottomLinksProps) => {
  const location = useLocation();
  // Serve a riconoscere link come "/#events"
  const currentRoute = `${location.pathname}${location.search}${location.hash}`;
  const links = buildBottomLinks(props);

  return (
    <div className="bottomLinks">
      <ul className="bottomLinks-list">
        {links.map(({ route, icon, label }) => {
          const active = route === currentRoute;
          return (
            <li className="bottomLinks-list-item" key={route}>
              <Link
                className={`bottomLinks-list-item-icon${active ? " is-active" : ""}`}
                to={route}
                aria-label={label}
                aria-current={
                  active
                    ? route.includes("#")
                      ? "location"
                      : "page"
                    : undefined
                }
                title={label}
              >
                {icon}
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
};

export default BottomLinks;
