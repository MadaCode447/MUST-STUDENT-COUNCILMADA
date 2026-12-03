import type { SocietyPostType } from "@prisma/client";

export type Embed = { kind: "iframe"; src: string } | { kind: "file"; src: string };

export const LEADER_ROLES = ["President", "Vice President", "Secretary", "Treasurer"] as const;

export const POST_TYPE_LABELS: Record<SocietyPostType, string> = {
  ANNOUNCEMENT: "Announcement",
  EVENT: "Event",
  ACTIVITY: "Activity",
  ACHIEVEMENT: "Achievement",
  MEETING: "Meeting",
  NOTICE: "Notice",
};

const YT_ID = /^[\w-]{6,20}$/;

/**
 * Turns a link into something safe to show: a YouTube or Vimeo player, or a direct MP4/WebM file.
 * Anything else returns null, so arbitrary HTML or scripts can never be embedded.
 */
export function embedFor(raw: string | null | undefined): Embed | null {
  if (!raw) return null;
  let u: URL;
  try { u = new URL(raw.trim()); } catch { return null; }
  if (u.protocol !== "https:") return null;
  const host = u.hostname.replace(/^www\./, "");

  if (host === "youtube.com" || host === "m.youtube.com") {
    const id = u.searchParams.get("v") ?? (u.pathname.startsWith("/embed/") ? u.pathname.split("/")[2] ?? "" : "");
    return id && YT_ID.test(id) ? { kind: "iframe", src: `https://www.youtube-nocookie.com/embed/${id}` } : null;
  }
  if (host === "youtu.be") {
    const id = u.pathname.slice(1);
    return YT_ID.test(id) ? { kind: "iframe", src: `https://www.youtube-nocookie.com/embed/${id}` } : null;
  }
  if (host === "vimeo.com") {
    const id = u.pathname.split("/").filter(Boolean).pop() ?? "";
    return /^\d+$/.test(id) ? { kind: "iframe", src: `https://player.vimeo.com/video/${id}` } : null;
  }
  if (/\.(mp4|webm)$/i.test(u.pathname)) return { kind: "file", src: u.toString() };
  return null;
}
