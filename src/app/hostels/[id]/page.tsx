import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { Container, PageHeader, Flash } from "@/components/ui";
import { getUser } from "@/lib/auth";
import { submitHostelSurveyAction, submitHostelComplaintAction } from "@/actions/hostels";

export default async function HostelDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; error?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const user = await getUser();
  const [h, settings] = await Promise.all([db.hostel.findFirst({
    where: { id, status: "ACTIVE" },
    include: {
      inspections: { where: { status: "APPROVED", OR: [{ validUntil: null }, { validUntil: { gt: new Date() } }] }, orderBy: { inspectedAt: "desc" }, take: 1 },
      surveyPeriods: { include: { responses: { where: { moderated: false }, orderBy: { createdAt: "desc" }, take: 500 } }, orderBy: { createdAt: "desc" } },
      complaints: { where: { reporterId: user?.id ?? "anonymous-no-user" }, orderBy: { createdAt: "desc" }, take: 10 },
    },
  }), db.hostelSettings.findUnique({ where: { id: "default" } })]);
  if (!h) notFound();
  const high = settings?.highlyRecommendedThreshold ?? 85;
  const recommendedThreshold = settings?.recommendedThreshold ?? 70;
  const conditional = settings?.conditionalThreshold ?? 50;
  const i = h.inspections[0];
  const openSurvey = user?.role === "STUDENT" ? h.surveyPeriods.find(p => p.status === "OPEN" && p.opensAt <= new Date() && p.closesAt >= new Date()) : undefined;
  const existingResponse = openSurvey && user?.role === "STUDENT"
    ? await db.hostelSurveyResponse.findUnique({ where: { periodId_studentId: { periodId: openSurvey.id, studentId: user.id } } })
    : null;
  const official = i ? (i.securityScore*20+i.sanitationScore*15+i.waterScore*15+i.electricityScore*10+i.roomConditionScore*15+i.internetScore*5+i.affordabilityScore*10+i.managementScore*10)/10 : null;
  const s = h.surveyPeriods.find(p=>p.responses.length>=p.minResponses);
  const vals = s ? s.responses.flatMap(r=>[r.security,r.cleanliness,r.water,r.electricity,r.bathrooms,r.roomCondition,r.internet,r.affordability,r.management,r.recommend]) : [];
  const satisfaction = vals.length ? vals.reduce((a,b)=>a+b,0)/vals.length*20 : null;
  const overall = official!==null && satisfaction!==null ? official*.6+satisfaction*.4 : null;
  const recommendation = i?.seriousSafetyConcern ? "Safety review required" : overall===null ? "Not yet rated" : overall>=high ? "Highly Recommended" : overall>=recommendedThreshold ? "Recommended" : overall>=conditional ? "Conditional — Improvements Needed" : "Not Recommended";
  return <>
    <PageHeader title={h.name} sub={h.location}><Link href="/hostels" className="font-semibold underline">← Back to hostel directory</Link></PageHeader>
    <Container>
      <Flash ok={sp.ok} error={sp.error} />
      {h.photoUrls.length>0 && <div className="mb-6 grid gap-3 sm:grid-cols-2">{h.photoUrls.map((url,n)=><img key={url} src={url} alt={`${h.name} photo ${n+1}`} className="h-56 w-full rounded-xl object-cover" />)}</div>}
      <div className="grid gap-6 md:grid-cols-2">
        <section className="card p-5"><h2 className="text-lg font-semibold">Accommodation information</h2>
          <p className="mt-3 text-sm">{h.description || "No description supplied."}</p>
          <p className="mt-2 text-sm"><strong>Distance from campus:</strong> {h.distanceKm===null?"Not provided":`${h.distanceKm} km`}</p>
          <p className="mt-3 text-sm"><strong>Rent:</strong> {h.monthlyRentMin!==null ? `MWK ${Number(h.monthlyRentMin).toLocaleString()}` : "Not provided"}{h.monthlyRentMax!==null ? ` – MWK ${Number(h.monthlyRentMax).toLocaleString()}` : ""}</p>
          <p className="mt-2 text-sm"><strong>Payment:</strong> {h.paymentArrangement || "Not provided"}</p>
          <p className="mt-2 text-sm"><strong>Room types:</strong> {h.roomTypes.join(", ") || "Not provided"}</p>
          <p className="mt-2 text-sm"><strong>Facilities:</strong> {h.facilities.join(", ") || "Not provided"}</p>
          <p className="mt-2 text-sm"><strong>Water:</strong> {h.waterAvailable===null ? "Not assessed" : h.waterAvailable ? "Available" : "Not available"}</p>
          <p className="mt-2 text-sm"><strong>Electricity:</strong> {h.electricityAvailable===null ? "Not assessed" : h.electricityAvailable ? "Available" : "Not available"}</p>
          <p className="mt-2 text-sm"><strong>Internet:</strong> {h.internetAvailable===null ? "Not assessed" : h.internetAvailable ? "Available" : "Not available"}</p>
          <p className="mt-2 text-sm"><strong>Security information:</strong> {h.securityDetails || "Not provided"}</p>
          <p className="mt-2 text-sm"><strong>Sanitation and hygiene:</strong> {h.sanitationDetails || "Not provided"}</p>
          {h.contactApproved && <div className="mt-4 border-t pt-3 text-sm"><strong>Approved contact details</strong><p>{h.contactName}</p><p>{h.contactPhone}</p><p>{h.contactEmail}</p></div>}
        </section>
        <section className="card p-5"><h2 className="text-lg font-semibold">SRC assessment and student feedback</h2>
          <p className="mt-3 text-2xl font-bold">{overall===null ? "Not yet rated" : `${overall.toFixed(1)} / 100`}</p>
          <p className="mt-1 text-sm font-semibold">{recommendation}</p>
          <div className="mt-4 space-y-2 text-sm"><p>SRC inspection score: {official===null ? "Unavailable" : `${official.toFixed(1)} / 100`}</p><p>Student satisfaction: {satisfaction===null ? "Unavailable — minimum response threshold not reached" : `${satisfaction.toFixed(1)} / 100`}</p><p>Student responses: {s?.responses.length ?? 0}</p><p>Last approved inspection: {i?.inspectedAt.toLocaleDateString() ?? "Not available"}</p>{i&&<div className="mt-3 grid grid-cols-2 gap-2 border-t pt-3 text-xs"><p>Security: {i.securityScore}/10</p><p>Sanitation: {i.sanitationScore}/10</p><p>Water: {i.waterScore}/10</p><p>Electricity: {i.electricityScore}/10</p><p>Room condition: {i.roomConditionScore}/10</p><p>Internet: {i.internetScore}/10</p><p>Affordability: {i.affordabilityScore}/10</p><p>Management: {i.managementScore}/10</p></div>}</div>
          {i?.seriousSafetyConcern && <p className="mt-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">A serious safety concern has been flagged. A positive recommendation is withheld pending review.</p>}
        </section>
      </div>
      {user?.role === "STUDENT" && openSurvey && <form action={submitHostelSurveyAction} className="card mt-8 grid gap-4 p-5">
        <h2 className="text-lg font-semibold">Student hostel survey</h2>
        <p className="text-sm text-slate-600">Rate your experience from 1 (very poor) to 5 (excellent). Your identity is kept private; only aggregated results are displayed.</p>
        <input type="hidden" name="periodId" value={openSurvey.id}/>
        <div className="grid gap-3 sm:grid-cols-2">
          {([["security","Security"],["cleanliness","Cleanliness"],["water","Water supply"],["electricity","Electricity"],["bathrooms","Bathrooms"],["roomCondition","Room conditions"],["internet","Internet"],["affordability","Affordability"],["management","Management"],["recommend","Likelihood to recommend"]] as const).map(([name,label])=><label key={name} className="text-sm font-medium">{label}<select name={name} required defaultValue={existingResponse?.[name] ?? ""} className="input mt-1 w-full"><option value="" disabled>Choose 1–5</option>{[1,2,3,4,5].map(n=><option key={n} value={n}>{n}</option>)}</select></label>)}
        </div>
        <label className="text-sm font-medium">Additional feedback (optional)<textarea name="feedback" maxLength={1200} rows={3} defaultValue={existingResponse?.feedback ?? ""} className="input mt-1 w-full"/></label>
        <p className="text-xs text-slate-500">One response per student for this survey period. You can update your response before the survey closes.</p>
        <button className="w-fit rounded-lg bg-must-600 px-5 py-2.5 font-semibold text-white">Submit student feedback</button>
      </form>}
      {!user && openSurvey && <p className="mt-6 text-sm"><Link href="/login" className="font-semibold text-must-700 underline">Log in</Link> to take part in the student hostel survey.</p>}
      {user?.role === "STUDENT" && <form action={submitHostelComplaintAction} className="card mt-8 grid gap-3 p-5">
        <h2 className="text-lg font-semibold">Report a safety or accommodation concern</h2>
        <p className="text-sm text-slate-600">Send a confidential report to the authorised SRC team. Your report is not shown publicly.</p>
        <input type="hidden" name="hostelId" value={h.id}/>
        <label className="text-sm font-medium">Report category<select required name="category" defaultValue="" className="input mt-1 w-full"><option value="" disabled>Select a category</option><option value="SECURITY">Security concern</option><option value="ELECTRICAL_HAZARD">Electrical hazard</option><option value="SANITATION">Sanitation or hygiene</option><option value="WATER">Water supply</option><option value="MISLEADING_INFORMATION">Misleading hostel information</option><option value="LANDLORD_CONDUCT">Landlord misconduct</option><option value="OTHER">Other</option></select></label>
        <label className="text-sm font-medium">Describe the concern<textarea required name="description" minLength={15} maxLength={2000} rows={4} className="input mt-1 w-full"/></label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="urgent"/> This concern needs urgent attention</label>
        <button className="w-fit rounded-lg bg-must-600 px-5 py-2.5 font-semibold text-white">Send confidential report</button>
      </form>}
      {user?.role === "STUDENT" && h.complaints.length > 0 && <section className="mt-8 card p-5"><h2 className="text-lg font-semibold">My confidential reports about this hostel</h2><div className="mt-3 grid gap-3">{h.complaints.map(q=><article key={q.id} className="rounded-lg border p-3"><div className="flex justify-between gap-2"><strong className="text-sm">{q.category.replaceAll("_"," ")}</strong><span className="text-xs text-slate-500">{q.status}</span></div><p className="mt-2 text-sm">{q.description}</p><p className="mt-1 text-xs text-slate-500">Submitted {q.createdAt.toLocaleDateString()}{q.urgent?" · Marked urgent":""}</p></article>)}</div></section>}
      <p className="mt-6 rounded-lg bg-slate-50 p-4 text-sm text-slate-600">The SRC assessment and recommendation are advisory. They do not constitute MUST accreditation or a guarantee of safety or service quality. Students should inspect the property, confirm current terms directly, and use their own judgement before making payments.</p>
    </Container>
  </>;
}
