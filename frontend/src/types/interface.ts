import type { FilterCategory } from "./types";
import type { LoanState } from "./loanState";
import type { EventBookingState } from "./eventBookingState";

interface CardProps {
  image: string;
  duration: string;
  title: string;
  description?: string;
  available_places?: number;
  available_books?: number;
  location: string;
  date?: string;
  btnTextCard?: string;
  btnState?: EventBookingState;
  onBtnClick?: () => void;
  secondBtnTextCard?: string;
  secondBtnState?: LoanState;
  onSecondBtnClick?: () => void;
  onDelete?: () => void;
}

export type { CardProps };

interface ReviewItem {
  id: number;
  author: string;
  subject: string | null;
  rating: number;
  comment: string;
  created_at: string;
}

interface ReviewsProps {
  reviews: ReviewItem[];
}

export type { ReviewItem, ReviewsProps };

interface WrapperProps<T> {
  subtitle?: string;
  title?: string;
  description?: string;
  items: T[];
  renderItem: (item: T) => React.ReactNode;
}

export type { WrapperProps };
interface FilterProps {
  category?: FilterCategory;
  onCategoryChange?: (category: FilterCategory) => void;
  onSearch: (term: string) => void;
  placeholder?: string;
}

export type { FilterProps };

interface ModalProps {
  onClose: () => void;
  title: string;
  paragraph: string;
  adminLogin?: boolean;
  actionLabel?: string;
  actionTo?: string;
  details?: React.ReactNode;
  onConfirm?: () => void;
  confirmLabel?: string;
  confirmDisabled?: boolean;
}

export type { ModalProps };

interface InputCustomProps {
  type: string;
  name?: string;
  required?: boolean;
  label: string;
  value?: string;
  accept?: string;
  autoComplete?: string;
  error?: string;
  onChange?: (e: React.ChangeEvent<HTMLInputElement>) => void;
}

export type { InputCustomProps };

interface ButtonProps {
  children: React.ReactNode;
  onClick?: () => void;
  type?: "button" | "submit" | "reset";
  disabled?: boolean;
}

export type { ButtonProps };

interface ToastProps {
  message: string;
  type?: "success" | "error";
  icon?: React.ReactNode;
  duration?: number;
  onClose: () => void;
}

export type { ToastProps };

interface FormProps {
  headerText: string;
  buttonText: string;
  linkText?: string;
}

export type { FormProps };

interface BottomLinksProps {
  route_1: string;
  route_2: string;
  route_3: string;
  route_4?: string;
  route_5?: string;
  icon_1: React.ReactNode;
  icon_2: React.ReactNode;
  icon_3: React.ReactNode;
  icon_4?: React.ReactNode;
  icon_5?: React.ReactNode;
  label_1: string;
  label_2: string;
  label_3: string;
  label_4?: string;
  label_5?: string;
}

export type { BottomLinksProps };

  interface StatTileProps {
  title: string;
  value: number;
  description: string;
  icon?: React.ReactNode;
}

export type { StatTileProps };

type TableRow = React.ReactNode[];

interface InfoTableProps {
  caption?: string;
  headers: string[];
  rows: TableRow[];
  onRowClick?: (rowIndex: number) => void;
}

export type { InfoTableProps, TableRow };