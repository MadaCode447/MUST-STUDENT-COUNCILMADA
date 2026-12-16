"use client";

export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, minHeight: "100vh", display: "grid", placeItems: "center", padding: "24px", background: "#f7faf8", color: "#183329", fontFamily: "Arial, sans-serif", textAlign: "center" }}>
        <main style={{ maxWidth: "620px" }}>
          <div aria-hidden="true" style={{ fontSize: "42px", marginBottom: "20px" }}>⚠️</div>
          <p style={{ color: "#16834a", fontSize: "13px", fontWeight: 700, letterSpacing: "2px" }}>MUST STUDENT COUNCIL</p>
          <h1 style={{ fontSize: "clamp(30px, 6vw, 44px)", margin: "12px 0" }}>We’ll be back soon!</h1>
          <p style={{ color: "#61736a", fontSize: "16px", lineHeight: 1.7 }}>Sorry for the inconvenience, but we’re experiencing a temporary problem. Please try again shortly.</p>
          <button type="button" onClick={() => reset()} style={{ marginTop: "20px", border: 0, borderRadius: "999px", padding: "13px 24px", background: "#16834a", color: "#fff", fontSize: "15px", fontWeight: 700, cursor: "pointer" }}>Try again</button>
          <p style={{ marginTop: "18px" }}><a href="/" style={{ color: "#16834a" }}>Return to homepage</a></p>
        </main>
      </body>
    </html>
  );
}
