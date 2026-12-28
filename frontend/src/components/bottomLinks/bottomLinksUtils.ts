import type { BottomLinkItem, BottomLinksProps } from "../../types/interface";

export const buildBottomLinks = (props: BottomLinksProps): BottomLinkItem[] => {
  const links: BottomLinkItem[] = [
    { route: props.route_1, icon: props.icon_1, label: props.label_1 },
    { route: props.route_2, icon: props.icon_2, label: props.label_2 },
    { route: props.route_3, icon: props.icon_3, label: props.label_3 },
  ];

  // Gli ultimi due slot non sono presenti in tutti i layout
  if (props.route_4 && props.icon_4 && props.label_4) {
    links.push({
      route: props.route_4,
      icon: props.icon_4,
      label: props.label_4,
    });
  }

  if (props.route_5 && props.icon_5 && props.label_5) {
    links.push({
      route: props.route_5,
      icon: props.icon_5,
      label: props.label_5,
    });
  }

  return links;
};
