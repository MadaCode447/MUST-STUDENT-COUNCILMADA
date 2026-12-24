// Shared constants and small helpers for MUST Lost & Found. No secrets, safe to import anywhere.
import type { IconName } from "@/components/Icon";

export const CATEGORIES = [
  "Phone", "Laptop", "Wallet", "ID Card", "Student ID", "Books", "Keys", "Bags", "Clothing", "Electronics", "Other",
] as const;

export const CATEGORY_ICON: Record<string, IconName> = {
  Phone: "mobile-screen-button", Laptop: "laptop", Wallet: "wallet", "ID Card": "id-card",
  "Student ID": "graduation-cap", Books: "book-open", Keys: "key", Bags: "bag-shopping",
  Clothing: "shirt", Electronics: "plug", Other: "box",
};

export const HELD_BY: Record<string, string> = {
  WITH_FINDER: "Still with finder",
  WITH_COUNCIL: "Handed to Student Council",
  WITH_SECURITY: "Handed to security office",
};

/** Statuses an administrator may set, by report type. */
export const LOST_STATUSES = ["LOST", "RETURNED"] as const;
export const FOUND_STATUSES = ["FOUND", "CLAIMED", "RETURNED"] as const;

export const STATUS_LABEL: Record<string, string> = {
  LOST: "Lost – Still Missing",
  FOUND: "Found – Awaiting Owner",
  CLAIMED: "Claimed – Ownership Being Verified",
  RETURNED: "Returned – Reunited With Owner",
};

/** Only the first name is ever shown publicly. */
export const firstName = (n: string) => n.trim().split(/\\s+/)[0] || "A student";

const EMAIL = /^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$/;
/** Accepts an email address or a phone number (9-15 digits, spaces, dashes, brackets and a leading + allowed). */
export const isValidContact = (v: string) => EMAIL.test(v) || /^\\+?\\d{9,15}$/.test(v.replace(/[\\s\\-()]/g, ""));

/** "2026-12-12" from a date input, read as midday Malawi time so the day never shifts. */
export const parseDay = (v: string) => new Date(`${v}T12:00:00+02:00`);

/** Today's date in Malawi, formatted for <input type="date">. */
export const todayInput = () => new Date(Date.now() + 2 * 3600_000).toISOString().slice(0, 10);

/** Only allow redirects back into the Lost & Found admin area. */
export const safeAdminBack = (v: string, fallback: string) =>
  v.startsWith("/admin/lost-and-found") && !v.startsWith("//") ? v : fallback;
