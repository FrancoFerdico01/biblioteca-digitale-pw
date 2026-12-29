import type {
  BookItem,
  EventBookingItem,
  EventItem,
  LoanItem,
  MyLoanItem,
  RegisterData,
  ReviewItemOut,
  ReviewPayload,
  User,
} from "../types/interface";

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
} from "../types/interface";
export type { ReviewKind, ReviewStatus } from "../types/types";

// Indirizzo del server e immagini caricate dalla biblioteca
export const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:8000";
export const getImageUrl = (imageUrl: string | null) =>
  imageUrl?.startsWith("/uploads/") ? `${API_URL}${imageUrl}` : imageUrl ?? "";

// Il token resta disponibile tra una visita e l'altra
const TOKEN_KEY = "access_token";
export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (token: string) => localStorage.setItem(TOKEN_KEY, token);
export const clearToken = () => localStorage.removeItem(TOKEN_KEY);
export const logout = clearToken;

// Status 0 indica che il server non è stato raggiunto
export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

// FastAPI restituisce "detail" come testo (409, 401) oppure come lista di errori di validazione (422)
const extractMessage = (body: unknown): string => {
  const detail = typeof body === "object" && body !== null && "detail" in body
    ? body.detail
    : undefined;
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) {
    const messages = detail.flatMap((item: unknown) => {
      if (typeof item !== "object" || item === null || !("msg" in item) || typeof item.msg !== "string") {
        return [];
      }
      const field = "loc" in item && Array.isArray(item.loc) ? item.loc.at(-1) : undefined;
      return [typeof field === "string" || typeof field === "number" ? `${field}: ${item.msg}` : item.msg];
    });
    if (messages.length > 0) return messages.join(", ");
  }
  return "Errore imprevisto";
};

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  // Con FormData il browser imposta da solo il Content-Type (multipart con boundary)
  if (typeof options.body === "string") headers.set("Content-Type", "application/json");

  const token = getToken();
  if (token) headers.set("Authorization", `Bearer ${token}`);

  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, { ...options, headers });
  } catch {
    throw new ApiError(0, "Server non raggiungibile");
  }

  // Le cancellazioni rispondono con 204 e non hanno un corpo JSON
  if (response.status === 204 && options.method === "DELETE") return undefined as T;

  let body: unknown;
  try {
    body = await response.json();
  } catch {
    throw new ApiError(
      response.status,
      response.ok ? "Risposta del server non valida" : "Errore imprevisto",
    );
  }
  if (!response.ok) throw new ApiError(response.status, extractMessage(body));
  return body as T;
}

// Registrazione, accesso e recupero dell'account
export const register = (data: RegisterData) =>
  request<{ message: string }>("/auth/register", { method: "POST", body: JSON.stringify(data) });

export const verifyEmail = (token: string) =>
  request<{ message: string }>("/auth/verify-email", { method: "POST", body: JSON.stringify({ token }) });

export const forgotPassword = (email: string) =>
  request<{ message: string }>("/auth/forgot-password", { method: "POST", body: JSON.stringify({ email }) });

export const resetPassword = (token: string, password: string) =>
  request<{ message: string }>("/auth/reset-password", {
    method: "POST",
    body: JSON.stringify({ token, password }),
  });

export const login = async (email: string, password: string) => {
  const { access_token } = await request<{ access_token: string }>("/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
  setToken(access_token);
};

export const getMe = () => request<User>("/auth/me");

// Gestione degli utenti
export const getUsers = () => request<User[]>("/users");

export const deleteUser = (id: number) => request<void>(`/users/${id}`, { method: "DELETE" });

export const deleteMyAccount = () => request<void>("/users/me", { method: "DELETE" });

// Catalogo dei libri
export const getBooks = () => request<BookItem[]>("/books");

export const createBook = (data: FormData) =>
  request<unknown>("/books", { method: "POST", body: data });

export const deleteBook = (id: number) => request<void>(`/books/${id}`, { method: "DELETE" });

// Eventi e relative prenotazioni
export const getEvents = () => request<EventItem[]>("/events");

export const createEvent = (data: FormData) =>
  request<unknown>("/events", { method: "POST", body: data });

export const deleteEvent = (id: number) => request<void>(`/events/${id}`, { method: "DELETE" });

export const bookEvent = (id: number) =>
  request<{ event_id: number; seats: number }>(`/events/${id}/bookings`, { method: "POST" });

export const getBookingsCount = () => request<{ total: number }>("/events/bookings/count");

export const getActiveBookings = () => request<EventBookingItem[]>("/events/bookings");

export const getMyEventBookings = () => request<EventBookingItem[]>("/events/bookings/me");

export const cancelEventBooking = (id: number) =>
  request<void>(`/events/bookings/${id}`, { method: "DELETE" });

// Prestiti dei libri
export const createLoan = (bookId: number) =>
  request<LoanItem>("/loans", { method: "POST", body: JSON.stringify({ book_id: bookId }) });

export const getActiveLoans = () => request<LoanItem[]>("/loans");

// Libri da restituire: annullati dall'utente o scaduti, in attesa della conferma di ricezione dell'admin
export const getLoansToReturn = () => request<LoanItem[]>("/loans/to-return");

export const confirmLoanReceipt = (id: number) =>
  request<LoanItem>(`/loans/${id}/receive`, { method: "POST" });

export const getMyLoans = () => request<MyLoanItem[]>("/loans/me");

export const cancelLoan = (id: number) => request<void>(`/loans/${id}`, { method: "DELETE" });

// Recensioni pubbliche, personali e da approvare
export const getPublicReviews = () => request<ReviewItemOut[]>("/reviews/public");

export const getMyReviews = () => request<ReviewItemOut[]>("/reviews/me");

export const getPendingReviews = () => request<ReviewItemOut[]>("/reviews/pending");

export const getApprovedReviews = () => request<ReviewItemOut[]>("/reviews/approved");

export const createReview = (payload: ReviewPayload) =>
  request<ReviewItemOut>("/reviews", { method: "POST", body: JSON.stringify(payload) });

export const updateReview = (id: number, payload: { rating: number; comment: string }) =>
  request<ReviewItemOut>(`/reviews/${id}`, { method: "PUT", body: JSON.stringify(payload) });

export const approveReview = (id: number) =>
  request<ReviewItemOut>(`/reviews/${id}/approve`, { method: "POST" });

export const rejectReview = (id: number) => request<void>(`/reviews/${id}`, { method: "DELETE" });
