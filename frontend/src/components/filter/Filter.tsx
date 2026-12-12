import { useState } from "react";
import { IoClose, IoSearchOutline } from "react-icons/io5";
import type { FilterCategory } from "../../types/types";
import type { FilterProps } from "../../types/interface";
import {useLocation} from "react-router-dom";
import { useTranslation } from "react-i18next";
import "./filter.css";

const categories: FilterCategory[] = ["all", "events", "books"];

const Filter = ({ category, onCategoryChange, onSearch, placeholder }: FilterProps) => {
  const { t } = useTranslation("filter");
  const [inputValue, setInputValue] = useState("");

  const location = useLocation();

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
            placeholder={placeholder ?? t("placeholder")}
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
      {location.pathname === "/" && onCategoryChange ? (
         <div className="filter-buttons">
        {categories.map((value) => (
          <button
            key={value}
            type="button"
            className={`filter-button-list${category === value ? " filter-button-list--active" : ""}`}
            aria-pressed={category === value}
            onClick={() => onCategoryChange(value)}
          >
            {t(value)}
          </button>
        ))}
      </div>
      ) : (
        null
      )}
     
    </div>
  );
};

export default Filter;