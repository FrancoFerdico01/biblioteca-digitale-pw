import { useState } from "react";
import FilterCategories from "./FilterCategories";
import { IoClose, IoSearchOutline } from "react-icons/io5";
import type { FilterProps } from "../../types/interface";
import { useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import "./filter.css";

const Filter = ({
  category,
  onCategoryChange,
  onSearch,
  placeholder,
}: FilterProps) => {
  const { t } = useTranslation("filter");
  const [inputValue, setInputValue] = useState("");
  const location = useLocation();
  const searchLabel = placeholder ?? t("placeholder");

  const handleChange = (value: string) => {
    setInputValue(value);
    onSearch(value);
  };

  return (
    <div className="filter">
      <div className="filter-input-container">
        <div className="filter-input-content">
          <input
            className="filter-input"
            type="text"
            placeholder={searchLabel}
            aria-label={searchLabel}
            value={inputValue}
            onChange={(e) => handleChange(e.target.value)}
          />
          {inputValue ? (
            <button
              className="filter-icon-button filter-icon-button--clear"
              type="button"
              aria-label={t("clear")}
              onClick={() => handleChange("")}
            >
              <IoClose size={20} />
            </button>
          ) : (
            <span className="filter-icon-button" aria-hidden="true">
              <IoSearchOutline size={20} />
            </span>
          )}
        </div>
      </div>
      {location.pathname === "/" && onCategoryChange && (
        <FilterCategories
          category={category}
          onCategoryChange={onCategoryChange}
        />
      )}
    </div>
  );
};

export default Filter;
