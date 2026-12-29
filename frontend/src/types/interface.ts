import type { FilterCategory, ReviewKind, ReviewStatus } from "./types";
import type { LoanState } from "./loanState";
import type { EventBookingState } from "./eventBookingState";

// Dati API degliutenti e registrazione
interface User {
  id: number;
  first_name: string;
  last_name: string;
  email: string;
  phone: string | null;
  is_admin: boolean;
  created_at: string;
  last_login: string | null;
}

interface RegisterData {
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  password: string;
}

// Dati API dei libri, eventi e prenotazioni
interface BookItem {
  id: number;
  title: string;
  author: string;
  genre: string | null;
  description: string | null;
  pickup_location: string | null;
  image_url: string | null;
  total_copies: number;
  available_copies: number;
  available: boolean;
}

interface EventItem {
  id: number;
  title: string;
  description: string | null;
  event_date: string;
  event_time: string;
  location: string;
  image_url: string | null;
  total_seats: number;
  available_seats: number;
}

interface EventBookingItem {
  id: number;
  user: { first_name: string; last_name: string; email: string };
  event: { id: number; title: string; event_date: string };
  seats: number;
  created_at: string;
}

// Dati API dei prestiti
interface LoanItem {
  id: number;
  book: { id?: number; title: string; author: string };
  user: { first_name: string; last_name: string; email: string };
  start_date: string;
  due_date: string;
  returned_at: string | null;
  cancelled_at: string | null;
  received_at: string | null;
}

interface MyLoanItem {
  id: number;
  book: { id: number; title: string; author: string };
  start_date: string;
  due_date: string;
  returned_at: string | null;
  cancelled_at: string | null;
  received_at: string | null;
}

// Dati API delle recensioni
interface ReviewItemOut {
  id: number;
  kind: ReviewKind;
  target_id: number | null;
  target_title: string | null;
  author_name: string;
  rating: number;
  comment: string;
  status: ReviewStatus;
  created_at: string;
  updated_at: string | null;
}

interface ReviewPayload {
  kind: ReviewKind;
  target_id: number | null;
  rating: number;
  comment: string;
}

export type {
  BookItem,
  EventBookingItem,
  EventItem,
  LoanItem,
  MyLoanItem,
  RegisterData,
  ReviewItemOut,
  ReviewPayload,
  User,
};

// Card e relativi elementi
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
  btnDisabled?: boolean;
  onBtnClick?: () => void;
  secondBtnTextCard?: string;
  secondBtnState?: LoanState;
  secondBtnDisabled?: boolean;
  onSecondBtnClick?: () => void;
  onDelete?: () => void;
}

export type { CardProps };

interface CardMediaProps {
  image: string;
  duration: string;
  title: string;
  onDelete?: () => void;
}

interface CardMetaProps {
  available_places?: number;
  available_books?: number;
  location: string;
  date?: string;
}

interface CardActionsProps {
  btnTextCard?: string;
  btnState: EventBookingState;
  btnDisabled?: boolean;
  onBtnClick?: () => void;
  secondBtnTextCard?: string;
  secondBtnState: LoanState;
  secondBtnDisabled?: boolean;
  onSecondBtnClick?: () => void;
}

export type { CardMediaProps, CardMetaProps, CardActionsProps };

// Modali di conferma della Home
interface HomeConfirmModalsProps {
  event: EventItem | null;
  book: BookItem | null;
  booking: boolean;
  loaning: boolean;
  onCloseEvent: () => void;
  onCloseBook: () => void;
  onConfirmBooking: () => void;
  onConfirmLoan: () => void;
}

export type { HomeConfirmModalsProps };

// Recupero password e verifica email
interface ResetPasswordFormProps {
  token: string | null;
}

export type { ResetPasswordFormProps };

interface VerifyEmailContentProps {
  token: string | null;
}

export type { VerifyEmailContentProps };

// Visualizzazione delle recensioni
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

// Tabelle e liste delle pagine amministrative
interface AdminReviewsTableProps {
  reviews: ReviewItemOut[];
  pending: boolean;
  processingIds: ReadonlySet<number>;
  onDecision: (review: ReviewItemOut, approve: boolean) => void;
  onDelete: (review: ReviewItemOut) => void;
}

export type { AdminReviewsTableProps };

interface CatalogLoansProps {
  loans: LoanItem[];
  onCancel: (loan: LoanItem) => void;
}

export type { CatalogLoansProps };

interface CatalogLoansToReturnProps {
  loans: LoanItem[];
  onConfirmReceipt: (loan: LoanItem) => void;
}

export type { CatalogLoansToReturnProps };

interface EventBookingsProps {
  bookings: EventBookingItem[];
  onCancel: (booking: EventBookingItem) => void;
}

export type { EventBookingsProps };

interface CommunityUsersTableProps {
  users: User[];
  totalUsers: number;
  onDelete: (user: User) => void;
}

export type { CommunityUsersTableProps };

interface DeleteAccountModalProps {
  onClose: () => void;
}

export type { DeleteAccountModalProps };

// Wrapper per le liste di elementi
interface WrapperProps<T> {
  subtitle?: string;
  title?: string;
  description?: string;
  asList?: boolean;
  items: T[];
  renderItem: (item: T) => React.ReactNode;
}

export type { WrapperProps };

// Filtri di ricerca e categorie
interface FilterProps {
  category?: FilterCategory;
  onCategoryChange?: (category: FilterCategory) => void;
  onSearch: (term: string) => void;
  placeholder?: string;
}

export type { FilterProps };

interface FilterCategoriesProps {
  category?: FilterCategory;
  onCategoryChange: (category: FilterCategory) => void;
}

export type { FilterCategoriesProps };

// Modali generiche e recensioni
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

interface ReviewModalProps {
  title: string;
  subject: string;
  initialRating?: number;
  initialComment?: string;
  submitting: boolean;
  onClose: () => void;
  onSubmit: (rating: number, comment: string) => void;
}

export type { ReviewModalProps };

// Campi e pulsanti dei form
interface InputCustomProps {
  type: React.HTMLInputTypeAttribute;
  name?: string;
  required?: boolean;
  label: string;
  value?: string;
  accept?: string;
  autoComplete?: string;
  error?: string;
  maxChars?: number;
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

// Messaggi del Toast
interface ToastProps {
  message: string;
  type?: "success" | "error";
  icon?: React.ReactNode;
  duration?: number;
  onClose: () => void;
}

export type { ToastProps };

// Form di accesso e registrazione
interface FormProps {
  headerText: string;
  buttonText: string;
  linkText?: string;
}

export type { FormProps };

type RegistrationField = keyof RegisterData;
type RegistrationErrors = Partial<Record<RegistrationField, string>>;

interface RegisterFieldsProps {
  errors: RegistrationErrors;
  onFieldChange: (field: RegistrationField) => void;
}

export type { RegistrationField, RegistrationErrors, RegisterFieldsProps };

// Link di navigazione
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

interface BottomLinkItem {
  route: string;
  icon: React.ReactNode;
  label: string;
}

export type { BottomLinkItem };

// Riepiloghi e tabelle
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