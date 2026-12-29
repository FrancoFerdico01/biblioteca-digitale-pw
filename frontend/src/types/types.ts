import type { ApiError } from "../services/api";
import type { EventBookingItem, InputCustomProps, LoanItem, ReviewItemOut } from "./interface";

// Filtri di ricerca
type FilterCategory = "all" | "events" | "books";

// Contatore dei caratteri nei form
type CharacterCountOptions = Pick<
  InputCustomProps,
  "value" | "maxChars" | "onChange"
> & {
  limitMessage: string;
};

// Tipi e stato delle recensioni
type ReviewKind = "book" | "event" | "site";
type ReviewStatus = "pending" | "approved";

// Controllo dell'accesso all'area amministrativa
type AccessStatus = "checking" | "admin" | "not-admin" | "not-logged" | "error";

// Stato dei prestiti nel catalogo
type LoanStatus = "onTime" | "dueSoon" | "overdue";

// Notifiche della pagina eventi
type EventsToastState =
  | { id: number; type: "success"; key: "deleteSuccess" | "bookingCancelSuccess" }
  | { id: number; type: "error"; error: ApiError }
  | { id: number; type: "error"; key: "unexpectedError" };

// Azioni e notifiche della pagina attività
type ActivityCancelTarget = { kind: "loan" | "booking"; id: number; title: string };
type ActivityReviewTarget = {
  kind: ReviewKind;
  targetId: number | null;
  subject: string;
  existing: ReviewItemOut | undefined;
};
type ActivityToastState = { id: number; type: "success" | "error"; text: string };

// Notifiche di recensioni, community e Home
type AdminReviewsToastState = { id: number; type: "success" | "error"; text: string };
type CommunityToastState = { id: number; type: "success" | "error"; text: string };
type HomeToastState = { id: number; type: "success" | "error"; text: string };

// Recupero password e verifica email
type ResetPasswordStatus = "form" | "success" | "invalid";
type ResetPasswordError = "passwordError" | "mismatch" | "genericError";
type VerifyEmailStatus = "loading" | "success" | "invalid" | "error";

// Stato del controllo prima dell'eliminazione dell'account
type DeleteAccountStatus = "checking" | "blocked" | "pendingReceipt" | "ready";

// Dati della dashboard
type DashboardData = {
  userCount: number;
  eventCount: number;
  bookingCount: number;
  bookCount: number;
  activeBookings: EventBookingItem[];
  activeLoans: LoanItem[];
  loansToReturnCount: number;
  approvedReviewCount: number;
  pendingReviewCount: number;
};

export type {
  AccessStatus,
  ActivityCancelTarget,
  ActivityReviewTarget,
  ActivityToastState,
  AdminReviewsToastState,
  CharacterCountOptions,
  CommunityToastState,
  DashboardData,
  DeleteAccountStatus,
  EventsToastState,
  FilterCategory,
  HomeToastState,
  LoanStatus,
  ResetPasswordError,
  ResetPasswordStatus,
  ReviewKind,
  ReviewStatus,
  VerifyEmailStatus,
};