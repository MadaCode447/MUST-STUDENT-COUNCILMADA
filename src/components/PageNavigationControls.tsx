"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

export function PageNavigationControls() {
  const router = useRouter();
  const [showTop, setShowTop] = useState(false);

  useEffect(() => {
    const updateVisibility = () => setShowTop(window.scrollY > 320);
    updateVisibility();
    window.addEventListener("scroll", updateVisibility, { passive: true });
    return () => window.removeEventListener("scroll", updateVisibility);
  }, []);

  return (
    <div className="fixed bottom-5 right-4 z-[60] flex flex-col items-center gap-2 sm:bottom-7 sm:right-7">
      <button
        type="button"
        onClick={() => {
          if (window.history.length > 1) router.back();
          else router.push("/");
        }}
        aria-label="Go to previous page"
        title="Go back"
        className="grid h-11 w-11 place-items-center rounded-full border border-orange-200 bg-white text-xl font-bold text-orange-700 shadow-lg transition hover:-translate-y-0.5 hover:bg-orange-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600"
      >
        <i className="fa-solid fa-arrow-left" aria-hidden="true" />
      </button>
      {showTop && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          aria-label="Back to top"
          title="Back to top"
          className="grid h-11 w-11 place-items-center rounded-full border border-orange-500 bg-orange-500 text-xl font-bold text-white shadow-lg transition hover:-translate-y-0.5 hover:bg-orange-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600"
        >
          <i className="fa-solid fa-arrow-up" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
