// Choices and limits for the request form (TKFW-122), shared by the page
// (src/components/RequestForm.tsx) and the Pages Function that files the
// ticket (functions/api/requests.ts) so the two cannot drift apart. The
// Function rejects any choice that is not listed here.

export const REQUEST_TYPES = [
  "New app",
  "Change to an existing app",
  "Something is broken",
  "Something else",
] as const;

/** Types that are about an app that already exists, so "Which app?" applies. */
export const EXISTING_APP_TYPES: readonly string[] = [
  "Change to an existing app",
  "Something is broken",
];

export const REQUEST_URGENCIES = [
  "Nice to have",
  "Would really help",
  "Need it",
] as const;

export const REQUEST_DEVICES = [
  "Phone",
  "Computer",
  "Both",
  "No preference",
] as const;

/** Longest answer accepted, in characters. */
export const REQUEST_LIMITS = {
  from: 80,
  title: 120,
  app: 200,
  text: 4000,
  code: 200,
} as const;
