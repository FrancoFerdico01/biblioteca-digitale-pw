import { useCallback, useEffect, useState } from "react";
import Card from "../../components/card/Card";
import Filter from "../../components/filter/Filter";
import Wrapper from "../../components/wrapper/Wrapper";
import Modal from "../../components/modal/Modal";
import Reviews from "../../components/reviews/Reviews";
import Loader from "../../components/loader/Loader";
import Toast from "../../components/toast/Toast";
import type { FilterCategory } from "../../types/types";
import { LoanState, loanStateLabelKey } from "../../types/loanState";
import { EventBookingState, eventBookingStateLabelKey } from "../../types/eventBookingState";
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
import type { ReviewItem } from "../../types/interface";
import { FaBookOpen, FaCalendarDays, FaClock, FaLocationDot, FaUsers } from "react-icons/fa6";
import { useTranslation } from "react-i18next";
import { useLocation } from "react-router-dom";
import "./home.css";

const matchesTerm = (term: string, ...fields: string[]) =>
  term === "" || fields.some((field) => field.toLowerCase().includes(term));

const formatDate = (isoDate: string, locale: string) =>
  new Date(`${isoDate}T00:00:00`).toLocaleDateString(locale, {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

const getLoanState = (book: BookItem, borrowedBookIds: Set<number>): LoanState => {
  if (borrowedBookIds.has(book.id)) return LoanState.Borrowed;
  if (book.available_copies <= 0) return LoanState.Unavailable;
  return LoanState.Available;
};

const getEventState = (event: EventItem, bookedEventIds: Set<number>): EventBookingState => {
  if (bookedEventIds.has(event.id)) return EventBookingState.Booked;
  if (event.available_seats <= 0) return EventBookingState.Unavailable;
  return EventBookingState.Available;
};

const Home = () => {
  const { t, i18n } = useTranslation("home");
  const location = useLocation();
  const dateLocale = i18n.resolvedLanguage === "en" ? "en-GB" : "it-IT";
  const [events, setEvents] = useState<EventItem[]>([]);
  const [books, setBooks] = useState<BookItem[]>([]);
  const [borrowedBookIds, setBorrowedBookIds] = useState<Set<number>>(new Set());
  const [bookedEventIds, setBookedEventIds] = useState<Set<number>>(new Set());
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [category, setCategory] = useState<FilterCategory>("all");
  const [loginModalOpen, setLoginModalOpen] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState<EventItem | null>(null);
  const [booking, setBooking] = useState(false);
  const [selectedBook, setSelectedBook] = useState<BookItem | null>(null);
  const [loaning, setLoaning] = useState(false);
  const [toast, setToast] = useState<{ id: number; type: "success" | "error"; text: string } | null>(null);
  const [scrollTarget, setScrollTarget] = useState<string | null>(null);
  const [siteReviews, setSiteReviews] = useState<ReviewItem[]>([]);
  const closeToast = useCallback(() => setToast(null), []);

  useEffect(() => {
    if (location.hash !== "#events" && location.hash !== "#featured-books") return;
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
    Promise.all([getEvents(), getBooks()])
      .then(([eventsData, booksData]) => {
        setEvents(eventsData);
        setBooks(booksData);
      })
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoaded(true));
  }, []);

  // Recensioni approvate (libri, eventi, sito): se il caricamento fallisce la sezione resta vuota
  useEffect(() => {
    getPublicReviews()
      .then((reviews) =>
        setSiteReviews(
          reviews.map((review) => ({
            id: review.id,
            author: review.author_name,
            subject: review.target_title,
            rating: review.rating,
            comment: review.comment,
            created_at: review.created_at,
          }))
        )
      )
      .catch(() => setSiteReviews([]));
  }, []);

  // Prestiti attivi dell'utente: servono per mostrare "Prestito in atto" sui libri già presi. Gli ospiti non li caricano
  useEffect(() => {
    if (getToken() === null) return;
    getMyLoans()
      .then((loans) =>
        setBorrowedBookIds(
          new Set(loans.filter((loan) => loan.returned_at === null).map((loan) => loan.book.id))
        )
      )
      .catch(() => setBorrowedBookIds(new Set()));
  }, []);

  // Prenotazioni agli eventi dell'utente: per mostrare "Sei già prenotato". Gli ospiti non le caricano
  useEffect(() => {
    if (getToken() === null) return;
    getMyEventBookings()
      .then((bookings) => setBookedEventIds(new Set(bookings.map((booking) => booking.event.id))))
      .catch(() => setBookedEventIds(new Set()));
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
    if (!selectedEvent || booking) return;
    const eventToBook = selectedEvent;
    setBooking(true);
    try {
      await bookEvent(eventToBook.id);
      setBookedEventIds((prev) => new Set(prev).add(eventToBook.id));
      // Aggiorno il posto disponibile localmente, senza ricaricare tutta la lista
      setEvents((prev) =>
        prev.map((item) =>
          item.id === eventToBook.id ? { ...item, available_seats: item.available_seats - 1 } : item
        )
      );
      setToast({ id: Date.now(), type: "success", text: t("bookingSuccess", { title: eventToBook.title }) });
    } catch (err) {
      setToast({
        id: Date.now(),
        type: "error",
        text: err instanceof ApiError ? err.message : t("unexpectedError"),
      });
    } finally {
      setBooking(false);
      setSelectedEvent(null);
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
    if (!selectedBook || loaning) return;
    const bookToLoan = selectedBook;
    setLoaning(true);
    try {
      const loan = await createLoan(bookToLoan.id);
      setBorrowedBookIds((prev) => new Set(prev).add(bookToLoan.id));
      setBooks((prev) =>
        prev.map((item) =>
          item.id === bookToLoan.id ? { ...item, available_copies: item.available_copies - 1 } : item
        )
      );
      setToast({
        id: Date.now(),
        type: "success",
        text: t("loanSuccess", { title: bookToLoan.title, date: new Date(`${loan.due_date}T00:00:00`).toLocaleDateString(dateLocale) }),
      });
    } catch (err) {
      setToast({
        id: Date.now(),
        type: "error",
        text: err instanceof ApiError ? err.message : t("unexpectedError"),
      });
    } finally {
      setLoaning(false);
      setSelectedBook(null);
    }
  };

  const visibleEvents =
    category !== "books"
      ? events.filter((event) =>
          matchesTerm(term, event.title, event.description ?? "", event.location)
        )
      : [];

  const visibleBooks =
    category !== "events"
      ? books.filter((book) =>
          matchesTerm(term, book.title, book.author, book.genre ?? "")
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
      {selectedEvent && (
        <Modal
          onClose={() => setSelectedEvent(null)}
          title={t("confirmBooking")}
          paragraph={t("bookingQuestion", { title: selectedEvent.title })}
          details={
            <div className="modal-event-details">
              <span>
                <FaCalendarDays aria-hidden="true" /> {formatDate(selectedEvent.event_date, dateLocale)}
              </span>
              <span>
                <FaClock aria-hidden="true" /> {selectedEvent.event_time}
              </span>
              <span>
                <FaLocationDot aria-hidden="true" /> {selectedEvent.location}
              </span>
              <span>
                <FaUsers aria-hidden="true" /> {t("availableSeats", { count: selectedEvent.available_seats })}
              </span>
            </div>
          }
          onConfirm={confirmBooking}
          confirmLabel={t("confirm")}
          confirmDisabled={booking || selectedEvent.available_seats <= 0}
        />
      )}
      {selectedBook && (
        <Modal
          onClose={() => setSelectedBook(null)}
          title={t("confirmLoan")}
          paragraph={t("loanQuestion", { title: selectedBook.title })}
          details={
            <div className="modal-event-details">
              <span>
                <FaBookOpen aria-hidden="true" /> {selectedBook.author}
              </span>
              <span>
                <FaCalendarDays aria-hidden="true" /> {t("loanDuration")}
              </span>
              <span>
                <FaLocationDot aria-hidden="true" /> {selectedBook.pickup_location ?? t("pickupLocation")}
              </span>
              <span>
                <FaUsers aria-hidden="true" /> {t("availableCopies", { count: selectedBook.available_copies })}
              </span>
            </div>
          }
          onConfirm={confirmLoan}
          confirmLabel={t("confirm")}
          confirmDisabled={loaning || selectedBook.available_copies <= 0}
        />
      )}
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
        {error && <p className="home-empty">{t("loadError", { error })}</p>}
        {loaded && !error && visibleEvents.length === 0 && visibleBooks.length === 0 && (
          <p className="home-empty">
            {searchTerm.trim() ? t("noResultsFor", { term: searchTerm.trim() }) : t("noResults")}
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
                  btnTextCard={t(eventBookingStateLabelKey[getEventState(event, bookedEventIds)])}
                  btnState={getEventState(event, bookedEventIds)}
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
                  secondBtnTextCard={t(loanStateLabelKey[getLoanState(book, borrowedBookIds)])}
                  secondBtnState={getLoanState(book, borrowedBookIds)}
                  onSecondBtnClick={() => handleLoan(book)}
                />
              )}
            />
          )}
        </section>
        {/* Le recensioni arriveranno dal backend in un passo successivo */}
        <Reviews reviews={siteReviews} />
      </div>
    </div>
  );
};

export default Home;
