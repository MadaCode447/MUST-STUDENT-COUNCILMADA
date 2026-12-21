import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { Container, PageHeader } from "@/components/ui";

export default async function HostelDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const h = await db.hostel.findFirst({
    where: { id, status: "ACTIVE" },
    include: {
      inspections: { where: { status: "APPROVED", OR: [{ validUntil: null }, { validUntil: { gt: new Date() } }] }, orderBy: { inspectedAt: "desc" }, take: 1 },
      surveyPeriods: { include: { responses: { where: { moderated: false } } }, orderBy: { createdAt: "desc" } },
    },
  });
  if (!h) notFound();
  const i = h.inspections[0];
  const official = i ? (i.securityScore*20+i.sanitationScore*15+i.waterScore*15+i.electricityScore*10+i.roomConditionScore*15+i.internetScore*5+i.affordabilityScore*10+i.managementScore*10)/10 : null;
  const s = h.surveyPeriods.find(p=>p.responses.length>=p.minResponses);
  const vals = s ? s.responses.flatMap(r=>[r.security,r.cleanliness,r.water,r.electricity,r.bathrooms,r.roomCondition,r.internet,r.affordability,r.management,r.recommend]) : [];
  const satisfaction = vals.length ? vals.reduce((a,b)=>a+b,0)/vals.length*20 : null;
  const overall = official!==null && satisfaction!==null ? official*.6+satisfaction*.4 : null;
  const recommendation = i?.seriousSafetyConcern ? "Safety review required" : overall===null ? "Not yet rated" : overall>=85 ? "Highly Recommended" : overall>=70 ? "Recommended" : overall>=50 ? "Conditional — Improvements Needed" : "Not Recommended";
  return <>
    <PageHeader title={h.name} sub={h.location}><Link href="/hostels" className="font-semibold underline">← Back to hostel directory</Link></PageHeader>
    <Container>
      {h.photoUrls.length>0 && <div className="mb-6 grid gap-3 sm:grid-cols-2">{h.photoUrls.map((url,n)=><img key={url} src={url} alt={`${h.name} photo ${n+1}`} className="h-56 w-full rounded-xl object-cover" />)}</div>}
      <div className="grid gap-6 md:grid-cols-2">
        <section className="card p-5"><h2 className="text-lg font-semibold">Accommodation information</h2>
          <p className="mt-3 text-sm">{h.description || "No description supplied."}</p>
          <p className="mt-3 text-sm"><strong>Rent:</strong> {h.monthlyRentMin!==null ? `MWK ${Number(h.monthlyRentMin).toLocaleString()}` : "Not provided"}{h.monthlyRentMax!==null ? ` – MWK ${Number(h.monthlyRentMax).toLocaleString()}` : ""}</p>
          <p className="mt-2 text-sm"><strong>Payment:</strong> {h.paymentArrangement || "Not provided"}</p>
          <p className="mt-2 text-sm"><strong>Room types:</strong> {h.roomTypes.join(", ") || "Not provided"}</p>
          <p className="mt-2 text-sm"><strong>Facilities:</strong> {h.facilities.join(", ") || "Not provided"}</p>
          <p className="mt-2 text-sm"><strong>Water:</strong> {h.waterAvailable===null ? "Not assessed" : h.waterAvailable ? "Available" : "Not available"}</p>
          <p className="mt-2 text-sm"><strong>Electricity:</strong> {h.electricityAvailable===null ? "Not assessed" : h.electricityAvailable ? "Available" : "Not available"}</p>
          <p className="mt-2 text-sm"><strong>Internet:</strong> {h.internetAvailable===null ? "Not assessed" : h.internetAvailable ? "Available" : "Not available"}</p>
          {h.contactApproved && <div className="mt-4 border-t pt-3 text-sm"><strong>Approved contact details</strong><p>{h.contactName}</p><p>{h.contactPhone}</p><p>{h.contactEmail}</p></div>}
        </section>
        <section className="card p-5"><h2 className="text-lg font-semibold">SRC assessment and student feedback</h2>
          <p className="mt-3 text-2xl font-bold">{overall===null ? "Not yet rated" : `${overall.toFixed(1)} / 100`}</p>
          <p className="mt-1 text-sm font-semibold">{recommendation}</p>
          <div className="mt-4 space-y-2 text-sm"><p>SRC inspection score: {official===null ? "Unavailable" : `${official.toFixed(1)} / 100`}</p><p>Student satisfaction: {satisfaction===null ? "Unavailable — minimum response threshold not reached" : `${satisfaction.toFixed(1)} / 100`}</p><p>Student responses: {s?.responses.length ?? 0}</p><p>Last approved inspection: {i?.inspectedAt.toLocaleDateString() ?? "Not available"}</p></div>
          {i?.seriousSafetyConcern && <p className="mt-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">A serious safety concern has been flagged. A positive recommendation is withheld pending review.</p>}
        </section>
      </div>
      <p className="mt-6 rounded-lg bg-slate-50 p-4 text-sm text-slate-600">The SRC assessment and recommendation are advisory. They do not constitute MUST accreditation or a guarantee of safety or service quality. Students should inspect the property, confirm current terms directly, and use their own judgement before making payments.</p>
    </Container>
  </>;
}
