"use client";

import { useEffect, useState } from "react";

const slides = [
  { src: "https://www.must.ac.mw/storage/457/must_uploads_20250205164146.png", alt: "MUST students working together during a study session", label: "Learning together" },
  { src: "https://www.must.ac.mw/storage/645/must_uploads_20260108100744.png", alt: "MUST student leaders gathered for a leadership meeting", label: "Student leadership" },
  { src: "https://www.must.ac.mw/storage/702/must_uploads_20260316150410.png", alt: "Students visiting MUST gathered on the campus steps", label: "Life on campus" },
  { src: "https://www.must.ac.mw/storage/976/must_uploads_20261216114317.png", alt: "Students presenting an innovation at a MUST science and technology workshop", label: "Innovation in action" },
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
      aria-label="MUST campus and student life photo slideshow"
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
