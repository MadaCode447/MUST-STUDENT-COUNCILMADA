"use client";

import { useEffect, useState } from "react";

const FLAKES = Array.from({ length: 34 }, (_, index) => ({
  left: (index * 37 + 11) % 100,
  delay: -((index * 7) % 18),
  duration: 12 + ((index * 5) % 11),
  size: 10 + ((index * 3) % 10),
  drift: ((index * 17) % 90) - 45,
}));

function isChristmasSeason(date: Date) {
  const month = date.getMonth();
  const day = date.getDate();
  return (month === 10 && day >= 25) || month === 11 || (month === 0 && day <= 5);
}

export function SeasonalCelebration() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    setVisible(isChristmasSeason(new Date()));
  }, []);

  if (!visible) return null;

  return (
    <>
      <div className="seasonal-greeting" role="status" aria-label="Season's greetings">
        <span aria-hidden="true">🎄</span>
        <span className="seasonal-greeting-text">Season&apos;s Greetings</span>
        <span aria-hidden="true">✨</span>
      </div>

      <div className="seasonal-snow" aria-hidden="true">
        {FLAKES.map((flake, index) => (
          <span
            className="seasonal-snowflake"
            key={index}
            style={{
              left: `${flake.left}%`,
              animationDelay: `${flake.delay}s`,
              animationDuration: `${flake.duration}s`,
              fontSize: `${flake.size}px`,
              ["--snow-drift" as string]: `${flake.drift}px`,
            } as React.CSSProperties}
          >
            ❄
          </span>
        ))}
      </div>

      <style jsx>{`
        .seasonal-greeting {
          position: relative;
          z-index: 31;
          display: flex;
          min-height: 30px;
          align-items: center;
          justify-content: center;
          gap: 0.55rem;
          padding: 0.35rem 0.75rem;
          background: linear-gradient(90deg, #0b5135, #126b45, #0b5135);
          color: #fff;
          font-size: 0.72rem;
          font-weight: 750;
          letter-spacing: 0.09em;
          text-transform: uppercase;
        }
        .seasonal-greeting span:first-child,
        .seasonal-greeting span:last-child { font-size: 0.9rem; }
        .seasonal-greeting-text {
          animation: seasonal-greeting-fade 3.8s ease-in-out infinite;
          will-change: opacity;
        }
        @keyframes seasonal-greeting-fade {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.12; }
        }
        .seasonal-snow {
          position: fixed;
          z-index: 40;
          inset: 0;
          overflow: hidden;
          pointer-events: none;
        }
        .seasonal-snowflake {
          position: absolute;
          top: -24px;
          color: #8ecfe0;
          opacity: 0.72;
          text-shadow: 0 1px 5px rgba(255,255,255,.9);
          user-select: none;
          animation-name: seasonal-fall;
          animation-timing-function: linear;
          animation-iteration-count: infinite;
          will-change: transform;
        }
        @keyframes seasonal-fall {
          0% { transform: translate3d(0, -5vh, 0) rotate(0deg); }
          50% { transform: translate3d(var(--snow-drift), 52vh, 0) rotate(180deg); }
          100% { transform: translate3d(0, 110vh, 0) rotate(360deg); }
        }
        @media (prefers-reduced-motion: reduce) {
          .seasonal-snow { display: none; }
          .seasonal-greeting-text { animation: none; opacity: 1; }
        }
      `}</style>
    </>
  );
}
