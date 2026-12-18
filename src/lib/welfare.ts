// Shared constants and helpers for Accommodation & Student Welfare. Safe to import anywhere (no secrets).

export const HALLS = 8;
export const ROOMS_PER_HALL = 65; // 8 halls x 65 rooms = 520 rooms

export const hallOptions: [string, string][] = Array.from({ length: HALLS }, (_, i) => [String(i + 1), `Hall ${i + 1}`]);
export const roomOptions: [string, string][] = Array.from({ length: ROOMS_PER_HALL }, (_, i) => [String(i + 1), `Room ${i + 1}`]);

export const ON_CAMPUS_CATEGORIES: [string, string][] = [
  ["ELECTRICITY", "Electricity problems"],
  ["LOCKS_DOORS", "Faulty room locks and doors"],
  ["WINDOWS", "Broken windows"],
  ["WATER", "Water shortages"],
  ["PLUMBING", "Plumbing problems"],
  ["FURNITURE", "Damaged furniture"],
  ["DRAINAGE", "Blocked drainage"],
  ["SANITATION", "Cleanliness and sanitation"],
  ["INTERNET", "Internet connectivity"],
  ["SECURITY", "Security concerns"],
  ["ROOMMATE", "Misunderstandings or conflicts between roommates"],
  ["HARASSMENT", "Harassment or other welfare concerns"],
  ["OTHER", "Other accommodation-related problem"],
];

export const OFF_CAMPUS_CATEGORIES: [string, string][] = [
  ["HIGH_RENT", "High rental charges"],
  ["LANDLORD", "Landlord or tenancy dispute"],
  ["WATER", "Water shortages"],
  ["ELECTRICITY", "Electricity problems"],
  ["SANITATION", "Poor sanitation"],
  ["UNSAFE", "Unsafe accommodation"],
  ["SECURITY", "Security concerns"],
  ["HARASSMENT", "Harassment"],
  ["EVICTION", "Unfair eviction threat"],
  ["TRANSPORT", "Transport challenges"],
  ["OTHER", "Other accommodation-related difficulty"],
];

export const ALL_CATEGORY_CODES = Array.from(new Set([...ON_CAMPUS_CATEGORIES, ...OFF_CAMPUS_CATEGORIES].map(([c]) => c)));

export function categoryLabel(area: string, code: string) {
  const list = area === "OFF_CAMPUS" ? OFF_CAMPUS_CATEGORIES : ON_CAMPUS_CATEGORIES;
  return list.find(([c]) => c === code)?.[1] ?? [...ON_CAMPUS_CATEGORIES, ...OFF_CAMPUS_CATEGORIES].find(([c]) => c === code)?.[1] ?? code;
}

export const OFF_CAMPUS_TYPES = ["Rented room", "Rented house (shared)", "Rented house (alone)", "Hostel or lodge", "Staying with family or friends", "Other"];

export const WELFARE_STATUSES = ["SUBMITTED", "UNDER_REVIEW", "FORWARDED", "AWAITING_RESPONSE", "RESOLVED", "CLOSED"] as const;
export const STATUS_LABEL: Record<string, string> = {
  SUBMITTED: "Submitted",
  UNDER_REVIEW: "Under review",
  FORWARDED: "Forwarded to the relevant university office",
  AWAITING_RESPONSE: "Awaiting response",
  RESOLVED: "Resolved",
  CLOSED: "Closed",
};

export const ACC_STATUSES = ["PENDING", "UNDER_REVIEW", "APPROVED", "REJECTED", "WAITLISTED"] as const;
export const ACC_STATUS_LABEL: Record<string, string> = {
  PENDING: "Pending",
  UNDER_REVIEW: "Under review",
  APPROVED: "Approved (subject to housing office)",
  REJECTED: "Not approved",
  WAITLISTED: "Waitlisted",
};

export const REQUEST_TYPES = ["FIRST_TIME", "WAITLIST", "RECONSIDERATION"] as const;
export const REQUEST_TYPE_LABEL: Record<string, string> = {
  FIRST_TIME: "I am requesting accommodation for the first time",
  WAITLIST: "Please consider me when a vacancy becomes available",
  RECONSIDERATION: "I am asking for reconsideration because of difficult circumstances",
};

export const UPDATE_KIND_LABEL: Record<string, string> = {
  CREATED: "Submitted",
  STATUS: "Status changed",
  ASSIGNED: "Assigned",
  RESPONSE: "Response",
  INFO_REQUEST: "More information requested",
  NOTE: "Internal note",
  STUDENT_INFO: "Student added information",
};

export const HOUSING_DISCLAIMER =
  "The Student Council does not allocate university rooms and cannot promise accommodation. Final allocation is decided by the university housing office under its official accommodation policies.";

export const CLOSED_REPORT_STATUSES = ["RESOLVED", "CLOSED"];

export const hallRoomLabel = (r: { area: string; hall: number | null; room: number | null; location: string | null }) =>
  r.area === "ON_CAMPUS" ? `Hall ${r.hall}, Room ${r.room}` : r.location ?? "Off campus";

/** "2026-03-14" from a date input, read as midday Malawi time so the day never shifts. */
export const parseDay = (v: string) => new Date(`${v}T12:00:00+02:00`);
export const todayInput = () => new Date(Date.now() + 2 * 3600_000).toISOString().slice(0, 10);

/** Statuses a person is told about in a notification. */
export const statusLine = (label: string) => `Status: ${label}.`;
