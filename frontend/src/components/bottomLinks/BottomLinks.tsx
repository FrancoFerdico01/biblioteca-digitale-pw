import { Link, useLocation } from "react-router-dom";
import type { BottomLinksProps } from "../../types/interface";
import "./bottomlinks.css";

const BottomLinks = ({
  route_1,
  route_2,
  route_3,
  route_4,
  route_5,
  icon_1,
  icon_2,
  icon_3,
  icon_4,
  icon_5,
  label_1,
  label_2,
  label_3,
  label_4,
  label_5,
}: BottomLinksProps) => {
  const location = useLocation();
  const currentRoute = `${location.pathname}${location.search}${location.hash}`;
  const links = [
    { route: route_1, icon: icon_1, label: label_1 },
    { route: route_2, icon: icon_2, label: label_2 },
    { route: route_3, icon: icon_3, label: label_3 },
    ...(route_4 && icon_4 && label_4 ? [{ route: route_4, icon: icon_4, label: label_4 }] : []),
    ...(route_5 && icon_5 && label_5 ? [{ route: route_5, icon: icon_5, label: label_5 }] : []),
  ];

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
                aria-current={active ? (route.includes("#") ? "location" : "page") : undefined}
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
