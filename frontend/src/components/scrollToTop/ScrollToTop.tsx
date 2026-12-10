import { useEffect } from "react";
import { useLocation } from "react-router-dom";

// Riporta la pagina in alto ad ogni cambio di percorso. "instant" evita che lo
// scroll-behavior: smooth globale animi il ritorno in alto dalla posizione precedente.
// Con un hash (es. /#events) lasciamo lo scroll alla pagina di destinazione.
const ScrollToTop = () => {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    if (hash) return;
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }, [pathname, hash]);

  return null;
};

export default ScrollToTop;
