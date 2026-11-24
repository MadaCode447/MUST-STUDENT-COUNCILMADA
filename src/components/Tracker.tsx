"use client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";

export function Tracker() {
  const path = usePathname();
  useEffect(() => {
    if (path.startsWith("/admin")) return;
    navigator.sendBeacon?.("/api/track", new Blob([JSON.stringify({ path })], { type: "application/json" }));
  }, [path]);
  return null;
}
