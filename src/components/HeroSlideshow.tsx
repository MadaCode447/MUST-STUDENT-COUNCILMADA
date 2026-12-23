"use client";

import { useEffect, useState } from "react";

// Reuse the two official MUST homepage photographs that were previously linked
// successfully. Keeping these as remote URLs avoids low-resolution local copies.
const slides = [
  {
    src: "https://www.must.ac.mw/storage/52/must_uploads_20231109104414.png",
    alt: "MUST academic buildings and central campus walkway",
    label: "The MUST campus",
  },
  {
    src: "https://www.must.ac.mw/storage/142/must_uploads_20240216101631.png",
    alt: "MUST academic building illuminated at night",
    label: "Campus architecture",
  },
];

export function HeroSlideshow() {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => setActive((current) => (current + 1) % slides.length), 6500);
    return () => window.clearInterval(timer);
  }, [paused]);

  const previous = () => setActive((current) => (current - 1 + slides.length) % slides.length);
  const next = () => setActive((current) => (current + 1) % slides.length);

  return (
    <div
      className="hull-hero-photo"
      role="region"
      aria-label="Official MUST homepage photo slideshow"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setPaused(false); }}
    >
      {slides.map((slide, index) => (
        <img
          key={slide.src}
          className={`hull-hero-slide ${active === index ? "is-active" : ""}`}
          src={slide.src}
          alt={slide.alt}
          aria-hidden={active !== index}
          loading={index === 0 ? "eager" : "lazy"}
        />
      ))}
      <div className="hull-hero-photo-caption" aria-live="polite">{slides[active].label}</div>
      <div className="hull-hero-controls" aria-label="Slideshow controls">
        <button type="button" onClick={previous} aria-label="Previous campus photo">‹</button>
        <div className="hull-hero-dots">
          {slides.map((slide, index) => (
            <button key={slide.src} type="button" className={active === index ? "is-active" : ""}
              onClick={() => setActive(index)} aria-label={`Show photo ${index + 1}: ${slide.label}`}
              aria-pressed={active === index} />
          ))}
        </div>
        <button type="button" onClick={next} aria-label="Next campus photo">›</button>
      </div>
      <a className="hull-hero-photo-credit" href="https://www.must.ac.mw/" target="_blank" rel="noreferrer">
        Photos: MUST official website
      </a>
    </div>
  );
}
