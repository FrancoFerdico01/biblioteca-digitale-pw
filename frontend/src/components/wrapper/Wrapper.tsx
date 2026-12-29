import { useEffect, useRef, useState } from "react";
import type { WrapperProps } from "../../types/interface";
import { useTranslation } from "react-i18next";
import "./wrapper.css";

const Wrapper = <T,>({
  subtitle,
  title,
  description,
  asList = false,
  items,
  renderItem,
}: WrapperProps<T>) => {
  const { t } = useTranslation("wrapper");
  const cardsRef = useRef<HTMLElement>(null);
  const CardsContainer = asList ? "ul" : "div";
  const [canScroll, setCanScroll] = useState({ left: false, right: false });

  const updateScrollState = () => {
    const el = cardsRef.current;
    if (!el) return;
    // Il margine evita che arrotondamenti di pochi pixel mostrino le frecce a fine corsa
    const left = el.scrollLeft > 4;
    const right = el.scrollLeft + el.clientWidth < el.scrollWidth - 4;
    // Non aggiorna lo stato se la possibilità di scorrimento è rimasta invariata
    setCanScroll((prev) =>
      prev.left === left && prev.right === right ? prev : { left, right },
    );
  };

  useEffect(() => {
    const el = cardsRef.current;
    if (!el) return;
    updateScrollState();
    // Il contenuto può cambiare dimensione senza che cambi la lista degli elementi
    const observer = new ResizeObserver(updateScrollState);
    observer.observe(el);
    return () => observer.disconnect();
  }, [items]);

  const scrollBy = (direction: 1 | -1) => {
    const el = cardsRef.current;
    if (!el) return;
    el.scrollBy({ left: direction * el.clientWidth * 0.8, behavior: "smooth" });
  };

  return (
    <div className="wrapper-container">
      {subtitle && <span className="wrapper-subtitle">{subtitle}</span>}
      {title && <h1 className="wrapper-title">{title}</h1>}
      {description && <p className="wrapper-description">{description}</p>}
      <div className="wrapper-cards-wrapper">
        <CardsContainer
          className={`wrapper-cards-container${asList ? " wrapper-cards-list" : ""}${canScroll.left ? " has-fade-left" : ""}${canScroll.right ? " has-fade-right" : ""}`}
          ref={(element: HTMLDivElement | HTMLUListElement | null) => {
            cardsRef.current = element;
          }}
          onScroll={updateScrollState}
        >
          {items.map((item) => renderItem(item))}
        </CardsContainer>
        {(canScroll.left || canScroll.right) && (
          <div className="wrapper-arrows">
            <button
              type="button"
              className="wrapper-arrow"
              onClick={() => scrollBy(-1)}
              disabled={!canScroll.left}
              aria-label={t("scrollLeft")}
            >
              ‹
            </button>
            <button
              type="button"
              className="wrapper-arrow"
              onClick={() => scrollBy(1)}
              disabled={!canScroll.right}
              aria-label={t("scrollRight")}
            >
              ›
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default Wrapper;
