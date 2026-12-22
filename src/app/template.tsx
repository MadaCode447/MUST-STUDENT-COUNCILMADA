import type { ReactNode } from "react";

/**
 * Next.js templates remount between route navigations.
 * This gives each page a calm entrance without changing page logic.
 */
export default function PageTemplate({ children }: { children: ReactNode }) {
  return <div className="route-transition">{children}</div>;
}
