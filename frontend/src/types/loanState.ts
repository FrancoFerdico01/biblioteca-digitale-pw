export const LoanState = {
  Available: "available",
  Borrowed: "borrowed",
  Unavailable: "unavailable",
} as const;

export type LoanState = (typeof LoanState)[keyof typeof LoanState];

export const loanStateLabelKey: Record<LoanState, string> = {
  [LoanState.Available]: "availableForLoan",
  [LoanState.Borrowed]: "borrowedForLoan",
  [LoanState.Unavailable]: "unavailableForLoan",
};
