export const EventBookingState = {
  Available: "available",
  Booked: "booked",
  Unavailable: "unavailable",
} as const;

export type EventBookingState = (typeof EventBookingState)[keyof typeof EventBookingState];

export const eventBookingStateLabelKey: Record<EventBookingState, string> = {
  [EventBookingState.Available]: "bookSeat",
  [EventBookingState.Booked]: "alreadyBooked",
  [EventBookingState.Unavailable]: "eventUnavailable",
};
