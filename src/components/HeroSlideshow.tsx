"use client";

import { useEffect, useState } from "react";

// Campus architecture photographs hosted by MUST and its official library website.
const slides = [
  {
    src: "https://www.must.ac.mw/storage/52/must_uploads_20231109104414.png",
    alt: "MUST main campus academic buildings, landscaped grounds and campus walkway",
    label: "The MUST campus",
  },
  {
    src: "https://www.must.ac.mw/storage/141/must_uploads_20240216101533.png",
    alt: "Main entrance road and gate structures at Malawi University of Science and Technology",
    label: "The university entrance",
  },
  {
    src: "https://library.must.ac.mw/_next/image?q=75&url=%2Fmust-library.JPG&w=1080",
    alt: "MUST library building and front courtyard",
    label: "The MUST library",
  },
  {
    src: "https://zodiakmalawi.com/images/Climate/AMNUST-08-11-2025.jpg",
    alt: "MUST's multi-storey academic building and landscaped campus grounds",
    label: "Academic architecture",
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
      aria-label="MUST campus buildings and architecture photo slideshow"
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
        Campus photographs: MUST official website
      </a>
    </div>
  );
}
