import { randomBytes, createHash } from "node:crypto";
import { redirect } from "next/navigation";

export const slugify = (s: string) =>
  s.toLowerCase().normalize("NFKD").replace(/[^\w\s-]/g, "").trim().replace(/[\s_-]+/g, "-").slice(0, 80);

export const uniqueSlug = (s: string) => `${slugify(s)}-${randomBytes(3).toString("hex")}`;

export const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O/1/I
export function randomCode(len: number) {
  const bytes = randomBytes(len);
  return Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join("");
}

/** Redirect back to a page with a one-shot message shown by <Flash/>. */
export function go(path: string, msg: { ok?: string; error?: string }): never {
  const q = new URLSearchParams();
  if (msg.ok) q.set("ok", msg.ok);
  if (msg.error) q.set("error", msg.error);
  redirect(`${path}${path.includes("?") ? "&" : "?"}${q}`);
}

export const fmtDate = (d: Date | string) =>
  new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "Africa/Blantyre" }).format(new Date(d));

export const fmtDateTime = (d: Date | string) =>
  new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Blantyre" }).format(new Date(d));

export const mwk = (n: number | { toString(): string }) =>
  "MWK " + Number(n.toString()).toLocaleString("en-GB", { maximumFractionDigits: 0 });

/** Parse a datetime-local value as Malawi time (CAT, UTC+2, no DST). */
export const parseLocal = (v: string) => new Date(`${v}:00+02:00`);

/** Format a Date for <input type="datetime-local"> in Malawi time. */
export const toLocalInput = (d: Date) => new Date(d.getTime() + 2 * 3600_000).toISOString().slice(0, 16);
