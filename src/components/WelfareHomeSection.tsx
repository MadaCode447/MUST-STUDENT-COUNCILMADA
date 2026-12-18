import Link from "next/link";

/** Homepage section with the three main welfare actions. Uses the same card styles as "Student services". */
export function WelfareHomeSection() {
  return (
    <section className="hull-section">
      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-10 lg:py-20">
        <div className="mb-9">
          <p className="hull-kicker">HOME AWAY FROM HOME</p>
          <h2 className="hull-section-title mt-2">Accommodation &amp; Student Welfare</h2>
        </div>
        <div className="hull-services">
          <Link href="/welfare/report/on-campus" className="hull-service hull-service-featured">
            <span>HALLS OF RESIDENCE</span>
            <h3>Report an accommodation problem</h3>
            <p>Electricity, water, locks, windows or anything else wrong in your hall and room. Confidential handling is available.</p>
            <strong>Report a problem ↗</strong>
          </Link>
          <Link href="/welfare/report/off-campus" className="hull-service">
            <span>LIVING OFF CAMPUS</span>
            <h3>Report an off-campus welfare issue</h3>
            <p>Rent, landlords, safety, utilities or eviction threats where you stay outside campus.</p>
            <strong>Report an issue ↗</strong>
          </Link>
          <Link href="/welfare/accommodation/request" className="hull-service">
            <span>WAITING LIST</span>
            <h3>Request on-campus accommodation</h3>
            <p>Ask the Council to support your request for a place in the halls. Allocation is decided by the housing office.</p>
            <strong>Make a request ↗</strong>
          </Link>
        </div>
      </div>
    </section>
  );
}
