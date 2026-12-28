import { useEffect, useId, useRef } from "react";

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

let openDialogs = 0;
let restoreScroll = () => {};

const lockPageScroll = () => {
  if (openDialogs === 0) {
    const elements = [document.documentElement, document.body];
    const previousStyles = elements.map((element) =>
      (["overflow-x", "overflow-y"] as const).map((property) => ({
        property,
        value: element.style.getPropertyValue(property),
        priority: element.style.getPropertyPriority(property),
      })),
    );
    elements.forEach((element) => {
      element.style.setProperty("overflow-x", "hidden");
      element.style.setProperty("overflow-y", "hidden");
    });
    restoreScroll = () => {
      elements.forEach((element, index) => {
        previousStyles[index].forEach(({ property, value, priority }) => {
          if (value) element.style.setProperty(property, value, priority);
          else element.style.removeProperty(property);
        });
      });
    };
  }
  openDialogs += 1;
};

const unlockPageScroll = () => {
  openDialogs -= 1;
  if (openDialogs === 0) restoreScroll();
};

const useModalAccessibility = (onClose: () => void) => {
  const dialogId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);

  // Mantiene aggiornato il callback senza dover riagganciare il listener a ogni render
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    // Il blocco resta attivo finché è aperto almeno un dialogo.
    lockPageScroll();
    const previouslyFocused =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    // Porta il focus nel dialogo e lo restituisce al trigger quando viene chiuso
    dialog.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onCloseRef.current();
        return;
      }
      if (event.key !== "Tab") return;

      const focusable = Array.from(
        dialog.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
      );
      if (focusable.length === 0) {
        event.preventDefault();
        dialog.focus();
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const activeElement = document.activeElement;
      // Tab e Shift+Tab non devono spostare il focus dietro al dialogo
      if (
        event.shiftKey &&
        (activeElement === first ||
          activeElement === dialog ||
          !dialog.contains(activeElement))
      ) {
        event.preventDefault();
        last.focus();
      } else if (
        !event.shiftKey &&
        (activeElement === last ||
          activeElement === dialog ||
          !dialog.contains(activeElement))
      ) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      unlockPageScroll();
      if (previouslyFocused?.isConnected) previouslyFocused.focus();
    };
  }, []);

  return { dialogId, dialogRef };
};

export default useModalAccessibility;
