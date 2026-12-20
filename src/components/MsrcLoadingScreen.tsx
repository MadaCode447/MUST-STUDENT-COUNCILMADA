"use client";

import { useEffect, useState } from "react";

export function MsrcLoadingScreen() {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const timer = window.setTimeout(() => setVisible(false), 10000);
    return () => window.clearTimeout(timer);
  }, []);

  if (!visible) return null;

  return (
    <div className="msrc-loader" role="status" aria-label="Loading MUST Student Representative Council">
      <div className="msrc-loader-content">
        <div className="msrc-loader-mark" aria-hidden="true">MSRC</div>
        <p className="msrc-loader-caption">MUST Student Representative Council</p>
        <div className="msrc-loader-track" aria-hidden="true"><span /></div>
        <span className="msrc-loader-status">Loading your student community</span>
      </div>
    </div>
  );
}
