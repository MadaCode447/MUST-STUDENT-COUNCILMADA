"use client";

import { useEffect, useState } from "react";

export function MsrcLoadingScreen() {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const timer = window.setTimeout(() => setVisible(false), 5000);
    return () => window.clearTimeout(timer);
  }, []);

  if (!visible) return null;

  return (
    <div className="msrc-loader" role="status" aria-label="Loading MUST Student Representative Council">
      <div className="msrc-loader-content">
        <div className="msrc-loader-mark" aria-hidden="true">MUST</div>
      </div>
    </div>
  );
}
