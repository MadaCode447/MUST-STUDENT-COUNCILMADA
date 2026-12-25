"use client";

import { useState } from "react";

type PasswordFieldProps = {
  label: string;
  name: string;
  required?: boolean;
  help?: string;
  autoComplete?: string;
  minLength?: number;
  maxLength?: number;
};

export function PasswordField({
  label, name, required, help, autoComplete = "current-password", minLength, maxLength,
}: PasswordFieldProps) {
  const [visible, setVisible] = useState(false);
  return (
    <div>
      <label htmlFor={name} className="label">{label}{required && " *"}</label>
      <div className="relative">
        <input id={name} name={name} type={visible ? "text" : "password"} required={required}
          autoComplete={autoComplete} minLength={minLength} maxLength={maxLength} className="input pr-12" />
        <button type="button" onClick={() => setVisible((current) => !current)}
          aria-label={visible ? "Hide password" : "Show password"} aria-pressed={visible}
          className="absolute inset-y-0 right-2 inline-flex w-10 items-center justify-center rounded-lg text-slate-500 transition hover:bg-orange-50 hover:text-orange-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-orange-500">
          {visible ? (
            <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 3l18 18" /><path d="M10.6 10.6a2 2 0 002.8 2.8" />
              <path d="M9.9 5.2A10.8 10.8 0 0112 5c5 0 8.5 4.5 9.5 7-.4 1.1-1.3 2.5-2.7 3.7" />
              <path d="M6.2 6.2C4.2 7.5 2.9 9.4 2.5 12c.7 2.1 4.1 7 9.5 7 1 0 2-.2 2.9-.5" />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M2.5 12s3.5-7 9.5-7 9.5 7 9.5 7-3.5 7-9.5 7-9.5-7-9.5-7z" /><circle cx="12" cy="12" r="2.7" />
            </svg>
          )}
        </button>
      </div>
      {help && <p className="mt-1.5 text-xs text-neutral-500">{help}</p>}
    </div>
  );
}
