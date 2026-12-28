"use client";

import { useEffect, useState } from "react";

const FLAKES = Array.from({ length: 30 }, (_, index) => ({
  left: (index * 37 + 11) % 100,
  delay: -((index * 7) % 18),
  duration: 10 + ((index * 5) % 10),
  size: 9 + ((index * 3) % 9),
  drift: ((index * 17) % 70) - 35,
}));

const TREATS = ["🍫", "🍓", "🍒", "🍫", "🍎", "🍓", "🍬", "🍒"];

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
    <div className="seasonal-celebration" aria-label="Christmas celebration">
      <div className="seasonal-greeting" role="status">
        <span aria-hidden="true">🎄</span>
        <span>Season&apos;s Greetings</span>
        <span aria-hidden="true">✨</span>
      </div>

      <div className="seasonal-treat-track" aria-hidden="true">
        <div className="seasonal-treat-row">
          {[...TREATS, ...TREATS].map((treat, index) => (
            <span key={index}>{treat}</span>
          ))}
        </div>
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
        .seasonal-celebration {
          position: absolute;
          z-index: 5;
          inset: 0;
          overflow: hidden;
          pointer-events: none;
        }
        .seasonal-greeting {
          position: absolute;
          z-index: 3;
          top: 0;
          left: 50%;
          display: flex;
          min-height: 32px;
          align-items: center;
          justify-content: center;
          gap: .55rem;
          padding: .35rem 1rem;
          border: 1px solid rgba(255,255,255,.22);
          border-top: 0;
          border-radius: 0 0 999px 999px;
          background: rgba(8, 73, 52, .92);
          color: #fff;
          font-size: .7rem;
          font-weight: 800;
          letter-spacing: .1em;
          text-transform: uppercase;
          white-space: nowrap;
          transform: translateX(-50%);
          animation: seasonal-blink 1.5s ease-in-out infinite;
        }
        .seasonal-greeting span:first-child,
        .seasonal-greeting span:last-child { font-size: .9rem; }
        .seasonal-treat-track {
          position: absolute;
          z-index: 2;
          top: 39px;
          left: 0;
          width: 100%;
          overflow: hidden;
          opacity: .96;
        }
        .seasonal-treat-row {
          display: flex;
          width: max-content;
          align-items: center;
          gap: clamp(1.3rem, 4vw, 3.2rem);
          padding: .2rem 0;
          animation: seasonal-marquee 26s linear infinite;
          will-change: transform;
        }
        .seasonal-treat-row span {
          display: inline-block;
          font-size: clamp(1.15rem, 2.6vw, 1.8rem);
          filter: drop-shadow(0 2px 3px rgba(0,0,0,.35));
        }
        .seasonal-snow {
          position: absolute;
          z-index: 1;
          inset: 0;
          overflow: hidden;
        }
        .seasonal-snowflake {
          position: absolute;
          top: -24px;
          color: #d9f5ff;
          opacity: .82;
          text-shadow: 0 1px 5px rgba(0,0,0,.35);
          user-select: none;
          animation: seasonal-fall linear infinite;
          will-change: transform;
        }
        @keyframes seasonal-fall {
          0% { transform: translate3d(0, -5vh, 0) rotate(0deg); }
          50% { transform: translate3d(var(--snow-drift), 52vh, 0) rotate(180deg); }
          100% { transform: translate3d(0, 105vh, 0) rotate(360deg); }
        }
        @keyframes seasonal-marquee {
          from { transform: translateX(0); }
          to { transform: translateX(-50%); }
        }
        @keyframes seasonal-blink {
          0%, 100% { opacity: 1; }
          50% { opacity: .48; }
        }
        @media (prefers-reduced-motion: reduce) {
          .seasonal-snow { display: none; }
          .seasonal-treat-row, .seasonal-greeting { animation: none; }
        }
      `}</style>
    </div>
  );
}
