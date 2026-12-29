"use client";

import { useEffect, useState } from "react";

function isChristmasSeason(date: Date) {
  const month = date.getMonth();
  const day = date.getDate();
  return (month === 10 && day >= 25) || month === 11 || (month === 0 && day <= 5);
}

export function ChristmasCape() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    setVisible(isChristmasSeason(new Date()));
  }, []);

  if (!visible) return null;

  return (
    <>
      <svg className="must-christmas-hat" viewBox="0 0 32 24" aria-hidden="true" focusable="false">
        <path d="M3 18 C7 9 13 3 22 2 C21 9 24 13 29 17 C20 20 10 21 3 18Z" fill="#c51f32" stroke="#8f1425" strokeWidth="1" />
        <path d="M3 18 C10 21 21 20 29 17" fill="none" stroke="#fff8ed" strokeWidth="4" strokeLinecap="round" />
        <circle cx="22" cy="2.5" r="3" fill="#fff8ed" />
      </svg>
      <style jsx>{`
        .must-christmas-hat { position:absolute; z-index:5; top:-13px; left:-5px; width:34px; height:26px; pointer-events:none; transform:rotate(-12deg); transform-origin:bottom center; filter:drop-shadow(0 2px 2px rgba(0,0,0,.28)); }

      `}</style>
    </>
  );
}
