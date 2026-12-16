"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

type Item = [href: string, label: string];
type Group = { label: string; items: Item[] };

export function MobileMenu({
  groups,
  showLogin,
}: {
  groups: Group[];
  showLogin: boolean;
}) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  return (
    <>
      <button
        type="button"
        className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[#145c36] transition hover:bg-[#e4f5e9] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#009639] lg:hidden"
        aria-label="Open navigation menu"
        aria-expanded={open}
        aria-controls="mobile-side-navigation"
        onClick={() => setOpen(true)}
      >
        <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
          <path d="M4 6h16M4 12h16M4 18h16" />
        </svg>
      </button>

      <div
        className={`fixed inset-0 z-[60] lg:hidden ${open ? "pointer-events-auto" : "pointer-events-none"}`}
        aria-hidden={!open}
      >
        <button
          type="button"
          tabIndex={open ? 0 : -1}
          aria-label="Close navigation menu"
          onClick={() => setOpen(false)}
          className={`absolute inset-0 h-full w-full bg-black/40 transition-opacity duration-300 ${open ? "opacity-100" : "opacity-0"}`}
        />

        <aside
          id="mobile-side-navigation"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation"
          className={`absolute inset-y-0 left-0 flex w-[min(86vw,360px)] flex-col overflow-y-auto border-r border-black/10 bg-white shadow-2xl transition-transform duration-300 ease-out ${open ? "translate-x-0" : "-translate-x-full"}`}
        >
          <div className="flex min-h-16 items-center justify-between border-b border-black/5 px-5">
            <span className="text-base font-semibold text-[#064b2b]">MUST Student Council</span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close navigation menu"
              tabIndex={open ? 0 : -1}
              className="grid h-10 w-10 place-items-center rounded-full text-[#145c36] transition hover:bg-[#e4f5e9]"
            >
              <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
                <path d="m6 6 12 12M18 6 6 18" />
              </svg>
            </button>
          </div>

          <nav className="flex-1 space-y-6 px-5 py-6" aria-label="Mobile">
            {groups.map((group) => (
              <section key={group.label}>
                <h2 className="mb-2 px-2 text-xs font-bold uppercase tracking-wider text-neutral-400">
                  {group.label}
                </h2>
                <div className="grid gap-1">
                  {group.items.map(([href, label]) => (
                    <Link
                      key={href}
                      href={href}
                      onClick={() => setOpen(false)}
                      tabIndex={open ? 0 : -1}
                      className="rounded-xl px-3 py-3 text-[15px] font-medium text-[#145c36] transition hover:bg-[#e4f5e9] hover:text-[#007a30]"
                    >
                      {label}
                    </Link>
                  ))}
                </div>
              </section>
            ))}

            {showLogin && (
              <Link
                href="/login"
                onClick={() => setOpen(false)}
                tabIndex={open ? 0 : -1}
                className="block rounded-xl px-3 py-3 text-[15px] font-medium text-[#145c36] transition hover:bg-[#e4f5e9]"
              >
                Log in
              </Link>
            )}
          </nav>
        </aside>
      </div>
    </>
  );
}
