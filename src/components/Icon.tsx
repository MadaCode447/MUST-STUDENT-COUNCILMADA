import type { HTMLAttributes } from "react";

export type IconName = "bed" | "graduation-cap" | "calendar" | "file" | "wallet" | "users" | "house" | "clipboard" | "heart" | "search" | "home" | "newspaper" | "hand-holding-heart" | "building" | "vote" | "message" | "chevron-right" | "arrow-up-right" | "menu" | "circle-info" | "shield" | "chart" | "settings" | "bell" | "folder" | "landmark" | "user" | "check-circle" | "ticket" | "phone" | "laptop" | "id-card" | "book-open" | "key" | "bag-shopping" | "shirt" | "plug" | "box" | "location-dot" | "mobile-screen-button" | "trophy" | "bullhorn" | "triangle-exclamation";
const ICON_CLASSES: Record<IconName, string> = {
  bed:"fa-solid fa-bed", "graduation-cap":"fa-solid fa-graduation-cap", calendar:"fa-solid fa-calendar-days",
  file:"fa-solid fa-file-lines", wallet:"fa-solid fa-wallet", users:"fa-solid fa-users", house:"fa-solid fa-house",
  clipboard:"fa-solid fa-clipboard-list", heart:"fa-solid fa-heart", search:"fa-solid fa-magnifying-glass",
  home:"fa-solid fa-house", newspaper:"fa-solid fa-newspaper", "hand-holding-heart":"fa-solid fa-hand-holding-heart",
  building:"fa-solid fa-building", vote:"fa-solid fa-check-to-slot", message:"fa-solid fa-message",
  "chevron-right":"fa-solid fa-chevron-right", "arrow-up-right":"fa-solid fa-arrow-up-right-from-square",
  menu:"fa-solid fa-bars", "circle-info":"fa-solid fa-circle-info", shield:"fa-solid fa-shield-halved",
  chart:"fa-solid fa-chart-column", settings:"fa-solid fa-gear", bell:"fa-solid fa-bell",
  folder:"fa-solid fa-folder-open", landmark:"fa-solid fa-landmark", user:"fa-solid fa-user", "check-circle":"fa-solid fa-circle-check",
  ticket:"fa-solid fa-ticket", phone:"fa-solid fa-phone", laptop:"fa-solid fa-laptop", "id-card":"fa-solid fa-id-card",
  "book-open":"fa-solid fa-book-open", key:"fa-solid fa-key", "bag-shopping":"fa-solid fa-bag-shopping",
  shirt:"fa-solid fa-shirt", plug:"fa-solid fa-plug", box:"fa-solid fa-box", "location-dot":"fa-solid fa-location-dot",
  "mobile-screen-button":"fa-solid fa-mobile-screen-button", trophy:"fa-solid fa-trophy",
  bullhorn:"fa-solid fa-bullhorn", "triangle-exclamation":"fa-solid fa-triangle-exclamation",
};
export function Icon({ name, className = "", ...props }: { name: IconName; className?: string } & Omit<HTMLAttributes<HTMLElement>, "children">) {
  return <i className={`${ICON_CLASSES[name]} ${className}`.trim()} aria-hidden="true" {...props} />;
}
