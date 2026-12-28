"use client";

import { useEffect, useState } from "react";

const FLAKES = Array.from({ length: 30 }, (_, index) => ({
  left: (index * 37 + 11) % 100,
  delay: -((index * 7) % 18),
  duration: 10 + ((index * 5) % 10),
  size: 9 + ((index * 3) % 9),
  drift: ((index * 17) % 70) - 35,
}));

const TREATS = ["🍫", "🍓", "🍒", "🍫", "🍎", "🍓", "🍬", "🍒", "🍇", "🍫", "🍓", "🍒"];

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
      <div className="seasonal-food-banner" aria-hidden="true">
        <div className="seasonal-food-track">
          {[0, 1, 2, 3].map((group) => (
            <div className="seasonal-food-row" key={group}>
              {TREATS.map((treat, index) => (
                <span key={index}>{treat}</span>
              ))}
            </div>
          ))}
        </div>
        <div className="seasonal-banner-shade" />
      </div>

      <div className="seasonal-greeting" role="status">
        <span aria-hidden="true">🎄</span>
        <span>Season&apos;s Greetings</span>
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
        .seasonal-celebration {
          position: absolute;
          z-index: 5;
          inset: 0;
          overflow: hidden;
          pointer-events: none;
        }
        .seasonal-food-banner {
          position: absolute;
          z-index: 2;
          top: 0;
          left: 0;
          width: 100%;
          height: clamp(116px, 17vw, 178px);
          overflow: hidden;
          background:
            radial-gradient(ellipse at 50% 50%, rgba(13, 92, 58, .88), rgba(5, 39, 31, .94)),
            linear-gradient(110deg, #7c1421, #0b573d 48%, #7c1421);
          border-bottom: 1px solid rgba(255,255,255,.2);
          box-shadow: 0 8px 24px rgba(0,0,0,.22);
          -webkit-mask-image: linear-gradient(to bottom, #000 0%, #000 76%, transparent 100%);
          mask-image: linear-gradient(to bottom, #000 0%, #000 76%, transparent 100%);
        }
        .seasonal-food-track {
          position: absolute;
          inset: -12px auto 0 0;
          display: flex;
          width: max-content;
          height: 100%;
          animation: seasonal-marquee 34s linear infinite;
          will-change: transform;
        }
        .seasonal-food-row {
          display: flex;
          flex: 0 0 auto;
          height: 100%;
          align-items: center;
          justify-content: space-around;
          gap: clamp(1.4rem, 4vw, 4rem);
          padding: 0 clamp(1rem, 3vw, 2.5rem);
        }
        .seasonal-food-row span {
          display: inline-block;
          font-size: clamp(2.8rem, 6.5vw, 5.6rem);
          line-height: 1;
          filter: drop-shadow(0 5px 5px rgba(0,0,0,.45));
          opacity: .95;
        }
        .seasonal-banner-shade {
          position: absolute;
          inset: 0;
          background: linear-gradient(90deg, rgba(5,30,23,.2), transparent 25%, rgba(5,30,23,.12) 75%, rgba(5,30,23,.2));
        }
        .seasonal-greeting {
          position: absolute;
          z-index: 4;
          top: clamp(35px, 5vw, 61px);
          left: 50%;
          display: flex;
          min-height: 48px;
          align-items: center;
          justify-content: center;
          gap: .7rem;
          padding: .55rem clamp(1rem, 3vw, 2rem);
          border: 1px solid rgba(255,255,255,.42);
          border-radius: 999px;
          background: rgba(4, 42, 31, .76);
          box-shadow: 0 5px 22px rgba(0,0,0,.28);
          color: #fff;
          font-size: clamp(.72rem, 1.6vw, 1rem);
          font-weight: 900;
          letter-spacing: .12em;
          text-transform: uppercase;
          white-space: nowrap;
          transform: translateX(-50%);
          text-shadow: 0 2px 5px rgba(0,0,0,.55);
          animation: seasonal-blink 1.5s ease-in-out infinite;
        }
        .seasonal-greeting span:first-child,
        .seasonal-greeting span:last-child { font-size: 1.25em; }
        .seasonal-snow {
          position: absolute;
          z-index: 3;
          inset: 0;
          overflow: hidden;
        }
        .seasonal-snowflake {
          position: absolute;
          top: -24px;
          color: #e8f8ff;
          opacity: .88;
          text-shadow: 0 1px 5px rgba(0,0,0,.4);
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
          50% { opacity: .5; }
        }
        @media (prefers-reduced-motion: reduce) {
          .seasonal-snow { display: none; }
          .seasonal-food-track, .seasonal-greeting { animation: none; }
        }
      `}</style>
    </div>
  );
}
