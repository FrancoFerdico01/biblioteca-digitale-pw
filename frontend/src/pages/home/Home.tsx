import { useCallback, useEffect, useRef, useState } from "react";
import Card from "../../components/card/Card";
import Filter from "../../components/filter/Filter";
import Wrapper from "../../components/wrapper/Wrapper";
import Modal from "../../components/modal/Modal";
import Reviews from "../../components/reviews/Reviews";
import Loader from "../../components/loader/Loader";
import Toast from "../../components/toast/Toast";
import HomeConfirmModals from "./HomeConfirmModals";
import {
  ApiError,
  getImageUrl,
  bookEvent,
  createLoan,
  getBooks,
  getEvents,
  getMyEventBookings,
  getMyLoans,
  getPublicReviews,
  getToken,
  type BookItem,
  type EventItem,
} from "../../services/api";
import type { FilterCategory, HomeToastState } from "../../types/types";
import { LoanState, loanStateLabelKey } from "../../types/loanState";
import {
  EventBookingState,
  eventBookingStateLabelKey,
} from "../../types/eventBookingState";
import type { ReviewItem } from "../../types/interface";
import { useTranslation } from "react-i18next";
import { useLocation } from "react-router-dom";
import { getErrorMessage } from "../../i18n/errorMessage";
import "./home.css";

const matchesTerm = (term: string, ...fields: string[]) =>
  term === "" || fields.some((field) => field.toLowerCase().includes(term));

const getLoanState = (
  book: BookItem,
  borrowedBookIds: Set<number>,
): LoanState => {
  if (borrowedBookIds.has(book.id)) return LoanState.Borrowed;
  if (book.available_copies <= 0) return LoanState.Unavailable;
  return LoanState.Available;
};

const getEventState = (
  event: EventItem,
  bookedEventIds: Set<number>,
): EventBookingState => {
  if (bookedEventIds.has(event.id)) return EventBookingState.Booked;
  if (event.available_seats <= 0) return EventBookingState.Unavailable;
  return EventBookingState.Available;
};

const Home = () => {
  const { t, i18n } = useTranslation("home");
  const location = useLocation();
  const dateLocale = i18n.resolvedLanguage === "en" ? "en-GB" : "it-IT";
  const isLoggedIn = getToken() !== null;
  const [events, setEvents] = useState<EventItem[]>([]);
  const [books, setBooks] = useState<BookItem[]>([]);
  const [borrowedBookIds, setBorrowedBookIds] = useState<Set<number>>(
    new Set(),
  );
  const [bookedEventIds, setBookedEventIds] = useState<Set<number>>(new Set());
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [category, setCategory] = useState<FilterCategory>("all");
  const [loginModalOpen, setLoginModalOpen] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState<EventItem | null>(null);
  const [booking, setBooking] = useState(false);
  const [selectedBook, setSelectedBook] = useState<BookItem | null>(null);
  const [loaning, setLoaning] = useState(false);
  const [toast, setToast] = useState<HomeToastState | null>(null);
  const [scrollTarget, setScrollTarget] = useState<string | null>(null);
  const [siteReviews, setSiteReviews] = useState<ReviewItem[]>([]);
  const [reviewsLoaded, setReviewsLoaded] = useState(false);
  const [reviewsError, setReviewsError] = useState<Error | null>(null);
  const [bookingsLoading, setBookingsLoading] = useState(isLoggedIn);
  const [loansLoading, setLoansLoading] = useState(isLoggedIn);
  const [bookingsError, setBookingsError] = useState<Error | null>(null);
  const [loansError, setLoansError] = useState<Error | null>(null);
  const mounted = useRef(false);
  const bookingRef = useRef(false);
  const loanRef = useRef(false);
  const closeToast = useCallback(() => setToast(null), []);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    if (location.hash !== "#events" && location.hash !== "#featured-books")
      return;
    setCategory("all");
    setSearchTerm("");
    setScrollTarget(location.hash.slice(1));
  }, [location.hash, location.key]);

  useEffect(() => {
    if (!loaded || !scrollTarget) return;
    document.getElementById(scrollTarget)?.scrollIntoView();
    setScrollTarget(null);
  }, [loaded, scrollTarget]);

  useEffect(() => {
    let active = true;
    Promise.all([getEvents(), getBooks()])
      .then(([eventsData, booksData]) => {
        if (!active) return;
        setEvents(eventsData);
        setBooks(booksData);
      })
      .catch((err: unknown) => {
        if (active)
          setError(err instanceof Error ? err : new Error(String(err)));
      })
      .finally(() => {
        if (active) setLoaded(true);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    getPublicReviews()
      .then((reviews) => {
        if (active)
          setSiteReviews(
            reviews.map((review) => ({
              id: review.id,
              author: review.author_name,
              subject: review.target_title,
              rating: review.rating,
              comment: review.comment,
              created_at: review.created_at,
            })),
          );
      })
      .catch((err: unknown) => {
        if (active)
          setReviewsError(err instanceof Error ? err : new Error(String(err)));
      })
      .finally(() => {
        if (active) setReviewsLoaded(true);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (getToken() === null) return;
    let active = true;
    getMyLoans()
      .then((loans) => {
        if (active)
          setBorrowedBookIds(
            new Set(
              loans
                .filter((loan) => loan.returned_at === null)
                .map((loan) => loan.book.id),
            ),
          );
      })
      .catch((err: unknown) => {
        if (active)
          setLoansError(err instanceof Error ? err : new Error(String(err)));
      })
      .finally(() => {
        if (active) setLoansLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (getToken() === null) return;
    let active = true;
    getMyEventBookings()
      .then((bookings) => {
        if (active)
          setBookedEventIds(new Set(bookings.map((item) => item.event.id)));
      })
      .catch((err: unknown) => {
        if (active)
          setBookingsError(err instanceof Error ? err : new Error(String(err)));
      })
      .finally(() => {
        if (active) setBookingsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const term = searchTerm.trim().toLowerCase();

  // Prenotazione riservata agli utenti loggati: per ora gli ospiti vedono la modale di accesso
  const handleBooking = (event: EventItem) => {
    if (getToken() === null) {
      setLoginModalOpen(true);
      return;
    }
    setSelectedEvent(event);
  };

  const confirmBooking = async () => {
    if (!selectedEvent || bookingRef.current) return;
    const eventToBook = selectedEvent;
    bookingRef.current = true;
    setBooking(true);
    try {
      await bookEvent(eventToBook.id);
      if (!mounted.current) return;
      setBookedEventIds((prev) => new Set(prev).add(eventToBook.id));
      // Aggiorno il posto disponibile localmente, senza ricaricare tutta la lista
      setEvents((prev) =>
        prev.map((item) =>
          item.id === eventToBook.id
            ? { ...item, available_seats: item.available_seats - 1 }
            : item,
        ),
      );
      setToast({
        id: Date.now(),
        type: "success",
        text: t("bookingSuccess", { title: eventToBook.title }),
      });
    } catch (err) {
      if (!mounted.current) return;
      setToast({
        id: Date.now(),
        type: "error",
        text:
          err instanceof ApiError ? getErrorMessage(err) : t("unexpectedError"),
      });
    } finally {
      bookingRef.current = false;
      if (mounted.current) {
        setBooking(false);
        setSelectedEvent(null);
      }
    }
  };
  // Prestito riservato agli utenti loggati, stessa logica della prenotazione evento
  const handleLoan = (book: BookItem) => {
    if (getToken() === null) {
      setLoginModalOpen(true);
      return;
    }
    setSelectedBook(book);
  };

  const confirmLoan = async () => {
    if (!selectedBook || loanRef.current) return;
    const bookToLoan = selectedBook;
    loanRef.current = true;
    setLoaning(true);
    try {
      const loan = await createLoan(bookToLoan.id);
      if (!mounted.current) return;
      setBorrowedBookIds((prev) => new Set(prev).add(bookToLoan.id));
      setBooks((prev) =>
        prev.map((item) =>
          item.id === bookToLoan.id
            ? { ...item, available_copies: item.available_copies - 1 }
            : item,
        ),
      );
      setToast({
        id: Date.now(),
        type: "success",
        text: t("loanSuccess", {
          title: bookToLoan.title,
          date: new Date(`${loan.due_date}T00:00:00`).toLocaleDateString(
            dateLocale,
          ),
        }),
      });
    } catch (err) {
      if (!mounted.current) return;
      setToast({
        id: Date.now(),
        type: "error",
        text:
          err instanceof ApiError ? getErrorMessage(err) : t("unexpectedError"),
      });
    } finally {
      loanRef.current = false;
      if (mounted.current) {
        setLoaning(false);
        setSelectedBook(null);
      }
    }
  };

  const visibleEvents =
    category !== "books"
      ? events.filter((event) =>
          matchesTerm(
            term,
            event.title,
            event.description ?? "",
            event.location,
          ),
        )
      : [];

  const visibleBooks =
    category !== "events"
      ? books.filter((book) =>
          matchesTerm(term, book.title, book.author, book.genre ?? ""),
        )
      : [];

  return (
    <div className="home">
      {loginModalOpen && (
        <Modal
          onClose={() => setLoginModalOpen(false)}
          title={t("bookingTitle")}
          paragraph={t("loginRequired")}
          actionLabel={t("login")}
          actionTo="/login"
        />
      )}
      <HomeConfirmModals
        event={selectedEvent}
        book={selectedBook}
        booking={booking}
        loaning={loaning}
        onCloseEvent={() => {
          if (!bookingRef.current) setSelectedEvent(null);
        }}
        onCloseBook={() => {
          if (!loanRef.current) setSelectedBook(null);
        }}
        onConfirmBooking={confirmBooking}
        onConfirmLoan={confirmLoan}
      />
      {toast && (
        <Toast
          key={toast.id}
          message={toast.text}
          type={toast.type}
          onClose={closeToast}
        />
      )}
      <div className="home-container">
        <Filter
          key={location.key}
          category={category}
          onCategoryChange={setCategory}
          onSearch={setSearchTerm}
        />
        {!loaded && <Loader />}
        {error && (
          <p className="home-empty" role="alert">
            {t("loadError", { error: getErrorMessage(error) })}
          </p>
        )}
        {isLoggedIn && bookingsError && (
          <p className="home-empty" role="alert">
            {t("bookingsLoadError", { error: getErrorMessage(bookingsError) })}
          </p>
        )}
        {isLoggedIn && loansError && (
          <p className="home-empty" role="alert">
            {t("loansLoadError", { error: getErrorMessage(loansError) })}
          </p>
        )}
        {loaded &&
          !error &&
          visibleEvents.length === 0 &&
          visibleBooks.length === 0 && (
            <p className="home-empty">
              {searchTerm.trim()
                ? t("noResultsFor", { term: searchTerm.trim() })
                : t("noResults")}
            </p>
          )}
        <section id="events">
          {visibleEvents.length > 0 && (
            <Wrapper
              subtitle={t("eventsSubtitle")}
              title={t("eventsTitle")}
              description={t("eventsDescription")}
              items={visibleEvents}
              renderItem={(event) => (
                <Card
                  key={event.id}
                  image={getImageUrl(event.image_url)}
                  duration={event.event_time}
                  title={event.title}
                  description={event.description ?? undefined}
                  available_places={event.available_seats}
                  location={event.location}
                  date={event.event_date}
                  btnTextCard={
                    isLoggedIn && bookingsLoading
                      ? t("checkingStatus")
                      : isLoggedIn && bookingsError
                        ? t("statusUnavailable")
                        : t(
                            eventBookingStateLabelKey[
                              getEventState(event, bookedEventIds)
                            ],
                          )
                  }
                  btnState={getEventState(event, bookedEventIds)}
                  btnDisabled={
                    isLoggedIn && (bookingsLoading || !!bookingsError)
                  }
                  onBtnClick={() => handleBooking(event)}
                />
              )}
            />
          )}
        </section>
        <section id="featured-books">
          {visibleBooks.length > 0 && (
            <Wrapper
              subtitle={t("booksSubtitle")}
              title={t("booksTitle")}
              description={t("booksDescription")}
              items={visibleBooks}
              renderItem={(book) => (
                <Card
                  key={book.id}
                  image={getImageUrl(book.image_url)}
                  duration={book.genre ?? ""}
                  title={book.title}
                  description={book.author}
                  available_books={book.available_copies}
                  location={book.pickup_location ?? ""}
                  secondBtnTextCard={
                    isLoggedIn && loansLoading
                      ? t("checkingStatus")
                      : isLoggedIn && loansError
                        ? t("statusUnavailable")
                        : t(
                            loanStateLabelKey[
                              getLoanState(book, borrowedBookIds)
                            ],
                          )
                  }
                  secondBtnState={getLoanState(book, borrowedBookIds)}
                  secondBtnDisabled={
                    isLoggedIn && (loansLoading || !!loansError)
                  }
                  onSecondBtnClick={() => handleLoan(book)}
                />
              )}
            />
          )}
        </section>
        {loaded && !reviewsLoaded && <Loader />}
        {reviewsError && (
          <p className="home-empty" role="alert">
            {t("reviewsLoadError", { error: getErrorMessage(reviewsError) })}
          </p>
        )}
        {reviewsLoaded && !reviewsError && <Reviews reviews={siteReviews} />}
      </div>
    </div>
  );
};

export default Home;
