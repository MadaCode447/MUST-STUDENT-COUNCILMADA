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
        <p className="msrc-loader-caption">MALAWI UNIVERSITY OF SCIENCE AND TECHNOLOGY</p>
        <p className="msrc-loader-subtitle">STUDENT REPRESENTATIVE COUNCIL</p>
        <div className="msrc-loader-track" aria-hidden="true"><span /></div>
        <span className="msrc-loader-status">Loading your student community</span>
      </div>
    </div>
  );
}
