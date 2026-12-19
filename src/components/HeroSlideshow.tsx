"use client";

import { useEffect, useState } from "react";

const slides = [
  {
    src: "https://api.mubas.ac.mw/storage/26fea35a-31b4-4d1b-bc30-56b98df08f44/1a227b2f2e7ee8c4bda7b85493a239e0.jpg",
    alt: "MUBAS campus building and landscaped grounds",
    label: "MUBAS campus",
  },
  {
    src: "https://api.mubas.ac.mw/storage/29a50733-21e9-47f5-aad1-fc2feba5e1e7/conversions/0e18709311ca7e0952a0b8fb50eb19f0-medium.jpg",
    alt: "MUBAS students attending a university orientation",
    label: "Student orientation",
  },
  {
    src: "https://api.mubas.ac.mw/storage/3544ea7b-4ebb-4ac2-9475-3e7bd946e69f/conversions/617f3ba7e184406e9a8c727857b1cf22-medium.jpg",
    alt: "MUBAS students interacting during orientation",
    label: "Student community",
  },
  {
    src: "https://api.mubas.ac.mw/storage/eb5bc015-532d-4fb2-90ab-0843d9052073/conversions/f584bc66a42c9adf81c6ec222257a447-medium.jpg",
    alt: "MUBAS university welcome and orientation event",
    label: "Welcome to MUBAS",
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
      aria-label="MUST campus buildings photo slideshow"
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
      <a className="hull-hero-photo-credit" href="https://www.mubas.ac.mw/gallery/picture/2026-new-students-orientation" target="_blank" rel="noreferrer">
        Photos: MUBAS official website
      </a>
    </div>
  );
}
