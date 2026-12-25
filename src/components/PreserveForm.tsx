"use client";

import { useEffect, useRef, type ReactNode } from "react";

/** Preserve non-secret entries across server-action redirects; never persist passwords or tokens. */
export function PreserveForm({ action, storageKey, className, children }: {
  action: (formData: FormData) => void | Promise<void>;
  storageKey: string;
  className?: string;
  children: ReactNode;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const key = `must-auth-form:${storageKey}`;
  useEffect(() => {
    const form = formRef.current;
    if (!form) return;
    try {
      const saved = sessionStorage.getItem(key);
      if (!saved) return;
      const values = JSON.parse(saved) as Record<string, string>;
      for (const [name, value] of Object.entries(values)) {
        const field = form.elements.namedItem(name);
        if (field instanceof HTMLInputElement && field.type !== "password" && field.type !== "hidden") field.value = value;
        else if (field instanceof HTMLSelectElement || field instanceof HTMLTextAreaElement) field.value = value;
      }
    } catch { sessionStorage.removeItem(key); }
  }, [key]);
  return <form ref={formRef} action={action} className={className} onSubmit={(event) => {
    const values: Record<string, string> = {};
    for (const [name, value] of new FormData(event.currentTarget).entries()) {
      if (typeof value === "string" && !/password|token|secret|code/i.test(name)) values[name] = value;
    }
    try { sessionStorage.setItem(key, JSON.stringify(values)); } catch { /* Storage may be unavailable. */ }
  }}>{children}</form>;
}
