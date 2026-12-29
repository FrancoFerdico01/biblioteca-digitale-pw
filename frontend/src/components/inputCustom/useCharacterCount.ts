import { useEffect, useRef, useState } from "react";
import type { CharacterCountOptions } from "../../types/types";

const useCharacterCount = ({
  value,
  maxChars,
  onChange,
  limitMessage,
}: CharacterCountOptions) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uncontrolledCount, setUncontrolledCount] = useState(0);
  const count =
    value === undefined ? uncontrolledCount : Array.from(value).length;
  const overLimit = maxChars !== undefined && count > maxChars;

  useEffect(() => {
    inputRef.current?.setCustomValidity(overLimit ? limitMessage : "");
  }, [limitMessage, overLimit]);

  useEffect(() => {
    const form = inputRef.current?.form;
    // Il reset nativo non scatena onChange, quindi aggiorno anche il contatore.
    const handleReset = () => {
      setUncontrolledCount(0);
      inputRef.current?.setCustomValidity("");
    };
    form?.addEventListener("reset", handleReset);
    return () => form?.removeEventListener("reset", handleReset);
  }, []);

  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const length = Array.from(event.target.value).length;
    setUncontrolledCount(length);
    // Valido subito la digitazione; l'effetto gestisce anche lingua e valori esterni.
    event.target.setCustomValidity(
      maxChars !== undefined && length > maxChars ? limitMessage : "",
    );
    onChange?.(event);
  };

  return { inputRef, count, overLimit, handleChange };
};

export default useCharacterCount;
