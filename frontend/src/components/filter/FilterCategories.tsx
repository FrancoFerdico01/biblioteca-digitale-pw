import { useTranslation } from "react-i18next";
import type { FilterCategoriesProps } from "../../types/interface";
import type { FilterCategory } from "../../types/types";

const categories: FilterCategory[] = ["all", "events", "books"];

const FilterCategories = ({
  category,
  onCategoryChange,
}: FilterCategoriesProps) => {
  const { t } = useTranslation("filter");

  return (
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
  );
};

export default FilterCategories;
