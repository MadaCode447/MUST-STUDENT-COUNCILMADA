"use client";

import { useEffect, useRef } from "react";

export function ScrollStory({ children }: { children: React.ReactNode }) {
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const scenes = Array.from(
      root.querySelectorAll<HTMLElement>(":scope > section, :scope > .hull-notice")
    );

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduceMotion || !("IntersectionObserver" in window)) {
      scenes.forEach((scene) => scene.classList.add("is-in-view"));
      return;
    }

    root.classList.add("is-enhanced");

    scenes.forEach((scene, index) => {
      scene.style.setProperty("--scene-delay", `${Math.min(index % 3, 2) * 90}ms`);
    });

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("is-in-view");
          observer.unobserve(entry.target);
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -8% 0px" }
    );

    scenes.forEach((scene) => observer.observe(scene));
    return () => observer.disconnect();
  }, []);

  return <div ref={rootRef} className="scroll-story">{children}</div>;
}
