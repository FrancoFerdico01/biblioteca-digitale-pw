export const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:8000";
export const getImageUrl = (imageUrl: string | null) =>
  imageUrl?.startsWith("/uploads/") ? `${API_URL}${imageUrl}` : imageUrl ?? "";
const TOKEN_KEY = "access_token";

export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (token: string) => localStorage.setItem(TOKEN_KEY, token);
export const clearToken = () => localStorage.removeItem(TOKEN_KEY);

export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

// FastAPI restituisce "detail" come testo (409, 401) oppure come lista di errori di validazione (422)
const extractMessage = (body: unknown): string => {
  const detail = (body as { detail?: unknown } | null)?.detail;
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) {
    return detail
      .map((d: { loc?: string[]; msg?: string }) => `${d.loc?.at(-1)}: ${d.msg}`)
      .join(", ");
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

  const body = await response.json().catch(() => null);
  if (!response.ok) throw new ApiError(response.status, extractMessage(body));
  return body as T;
}

export interface User {
  id: number;
  first_name: string;
  last_name: string;
  email: string;
  phone: string | null;
  is_admin: boolean;
  created_at: string;
  last_login: string | null;
}

export interface RegisterData {
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  password: string;
}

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

export const getUsers = () => request<User[]>("/users");

export const deleteUser = (id: number) => request<void>(`/users/${id}`, { method: "DELETE" });

export interface BookItem {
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

export interface EventItem {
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

export const getBooks = () => request<BookItem[]>("/books");

export const getEvents = () => request<EventItem[]>("/events");

export const createBook = (data: FormData) =>
  request<unknown>("/books", { method: "POST", body: data });

export const createEvent = (data: FormData) =>
  request<unknown>("/events", { method: "POST", body: data });

export const deleteBook = (id: number) => request<void>(`/books/${id}`, { method: "DELETE" });

export const deleteEvent = (id: number) => request<void>(`/events/${id}`, { method: "DELETE" });

export const bookEvent = (id: number) =>
  request<{ event_id: number; seats: number }>(`/events/${id}/bookings`, { method: "POST" });

export const getBookingsCount = () => request<{ total: number }>("/events/bookings/count");

export interface EventBookingItem {
  id: number;
  user: { first_name: string; last_name: string; email: string };
  event: { id: number; title: string; event_date: string };
  seats: number;
  created_at: string;
}

export const getActiveBookings = () => request<EventBookingItem[]>("/events/bookings");

export const getMyEventBookings = () => request<EventBookingItem[]>("/events/bookings/me");

export interface LoanItem {
  id: number;
  book: { id?: number; title: string; author: string };
  user: { first_name: string; last_name: string; email: string };
  start_date: string;
  due_date: string;
  returned_at: string | null;
}

export const createLoan = (bookId: number) =>
  request<LoanItem>("/loans", { method: "POST", body: JSON.stringify({ book_id: bookId }) });

export const getActiveLoans = () => request<LoanItem[]>("/loans");

export interface MyLoanItem {
  id: number;
  book: { id: number; title: string; author: string };
  start_date: string;
  due_date: string;
  returned_at: string | null;
}

export const getMyLoans = () => request<MyLoanItem[]>("/loans/me");

export const cancelLoan = (id: number) => request<void>(`/loans/${id}`, { method: "DELETE" });

export const cancelEventBooking = (id: number) =>
  request<void>(`/events/bookings/${id}`, { method: "DELETE" });

export type ReviewKind = "book" | "event" | "site";
export type ReviewStatus = "pending" | "approved";

export interface ReviewItemOut {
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

export interface ReviewPayload {
  kind: ReviewKind;
  target_id: number | null;
  rating: number;
  comment: string;
}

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

export const logout = clearToken;
