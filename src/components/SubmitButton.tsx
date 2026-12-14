"use client";
import type { ReactNode } from "react";
import { useFormStatus } from "react-dom";

/** Submit button that disables itself and shows progress while a server action runs (prevents double submits). */
export function SubmitButton({ children, pendingText = "Sending…", className = "btn" }: {
  children: ReactNode; pendingText?: string; className?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={className} disabled={pending} aria-busy={pending}>
      {pending ? pendingText : children}
    </button>
  );
}
