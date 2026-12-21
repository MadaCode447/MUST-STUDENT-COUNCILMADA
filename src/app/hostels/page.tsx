import Link from "next/link";
import { db } from "@/lib/db";
import { Container, Empty, PageHeader } from "@/components/ui";

export const metadata = { title: "Hostel Assessment & Accommodation Guide" };

function inspectionScore(i: {
  securityScore: number; sanitationScore: number; waterScore: number; electricityScore: number;
  roomConditionScore: number; internetScore: number; affordabilityScore: number; managementScore: number;
}) {
  return (
    i.securityScore * 20 + i.sanitationScore * 15 + i.waterScore * 15 +
    i.electricityScore * 10 + i.roomConditionScore * 15 + i.internetScore * 5 +
    i.affordabilityScore * 10 + i.managementScore * 10
  ) / 10;
}

export default async function HostelsPage({ searchParams }: { searchParams: Promise<{ q?: string; location?: string; sort?: string }> }) {
  const sp = await searchParams;
  const q = (sp.q ?? "").trim();
  const location = (sp.location ?? "").trim();
  const [hostels, settings] = await Promise.all([db.hostel.findMany({
    where: {
      status: "ACTIVE",
      ...(q ? { OR: [{ name: { contains: q, mode: "insensitive" } }, { location: { contains: q, mode: "insensitive" } }] } : {}),
      ...(location ? { location: { contains: location, mode: "insensitive" } } : {}),
    },
    include: {
      inspections: { where: { status: "APPROVED", OR: [{ validUntil: null }, { validUntil: { gt: new Date() } }] }, orderBy: { inspectedAt: "desc" }, take: 1 },
      surveyPeriods: { include: { responses: { where: { moderated: false } } }, orderBy: { createdAt: "desc" } },
    },
  });

  const entries = hostels.map((h) => {
    const inspection = h.inspections[0];
    const survey = h.surveyPeriods.find((p) => p.responses.length >= p.minResponses);
    const official = inspection ? inspectionScore(inspection) : null;
    const surveyValues = survey ? survey.responses.flatMap((r) => [r.security,r.cleanliness,r.water,r.electricity,r.bathrooms,r.roomCondition,r.internet,r.affordability,r.management,r.recommend]) : [];
    const satisfaction = surveyValues.length ? surveyValues.reduce((a,b)=>a+b,0) / surveyValues.length * 20 : null;
    const overall = official !== null && satisfaction !== null ? official * 0.6 + satisfaction * 0.4 : null;
    const blocked = !!inspection?.seriousSafetyConcern;
    const recommendation = blocked ? "Safety review required" : overall === null ? "Not yet rated" : overall >= high ? "Highly Recommended" : overall >= recommended ? "Recommended" : overall >= conditional ? "Conditional — Improvements Needed" : "Not Recommended";
    return { hostel: h, official, satisfaction, overall, recommendation, inspectedAt: inspection?.inspectedAt ?? null, responseCount: survey?.responses.length ?? 0 };
  });
  const sorted = [...entries].sort((a,b) => sp.sort === "cheapest"
    ? Number(a.hostel.monthlyRentMin ?? 999999999) - Number(b.hostel.monthlyRentMin ?? 999999999)
    : sp.sort === "closest" ? (a.hostel.distanceKm ?? 999999) - (b.hostel.distanceKm ?? 999999)
    : sp.sort === "recent" ? (b.inspectedAt?.getTime() ?? 0) - (a.inspectedAt?.getTime() ?? 0)
    : (b.overall ?? -1) - (a.overall ?? -1));

  return (
    <>
      <PageHeader title="Hostel Assessment & Accommodation Guide" sub="Explore accommodation options used by MUST students, informed by SRC inspections and student feedback." />
      <Container>
        <form action="/hostels" method="get" className="card mb-6 grid gap-3 p-4 md:grid-cols-4">
          <label className="text-sm font-medium">Search
            <input name="q" defaultValue={q} placeholder="Hostel name or area" className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
          </label>
          <label className="text-sm font-medium">Location
            <input name="location" defaultValue={location} placeholder="Area or town" className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
          </label>
          <label className="text-sm font-medium">Sort by
            <select name="sort" defaultValue={sp.sort ?? "rating"} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2">
              <option value="rating">Highest overall score</option><option value="cheapest">Lowest starting rent</option><option value="closest">Closest to campus</option><option value="recent">Recently inspected</option>
            </select>
          </label>
          <button className="self-end rounded-lg bg-must-600 px-4 py-2 font-semibold text-white">Apply filters</button>
        </form>
        {sorted.length === 0 ? <Empty>No active hostels match your search yet. The directory will show hostels after they are registered and approved for publication.</Empty> : (
          <div className="grid gap-4 md:grid-cols-2">
            {sorted.map(({hostel:h,official,satisfaction,overall,recommendation,inspectedAt,responseCount}) => (
              <article key={h.id} className="card p-5">
                {h.photoUrls[0] && <img src={h.photoUrls[0]} alt={h.name} className="mb-4 h-48 w-full rounded-lg object-cover" />}
                <h2 className="text-xl font-semibold">{h.name}</h2>
                <p className="mt-1 text-sm text-slate-600">{h.location}{h.distanceKm !== null ? ` · ${h.distanceKm} km from campus` : ""}</p>
                <p className="mt-3 text-sm">Rent: {h.monthlyRentMin !== null ? `MWK ${Number(h.monthlyRentMin).toLocaleString()}` : "Not provided"}{h.monthlyRentMax !== null ? ` – MWK ${Number(h.monthlyRentMax).toLocaleString()}` : ""}</p>
                <p className="mt-2 text-sm font-semibold">{recommendation}</p>
                <div className="mt-3 grid grid-cols-3 gap-2 text-sm">
                  <p><strong>{overall === null ? "—" : overall.toFixed(1)}</strong><br/><span className="text-slate-500">Overall /100</span></p>
                  <p><strong>{official === null ? "—" : official.toFixed(1)}</strong><br/><span className="text-slate-500">SRC inspection</span></p>
                  <p><strong>{satisfaction === null ? "—" : satisfaction.toFixed(1)}</strong><br/><span className="text-slate-500">Student score</span></p>
                </div>
                <p className="mt-2 text-xs text-slate-500">Student responses: {responseCount}{inspectedAt ? ` · Last inspection: ${inspectedAt.toLocaleDateString()}` : " · No current approved inspection"}</p>
                <Link href={`/hostels/${h.id}`} className="mt-4 inline-flex font-semibold text-must-700 hover:underline">View hostel details →</Link>
              </article>
            ))}
          </div>
        )}
        <p className="mt-8 rounded-lg bg-slate-50 p-4 text-sm text-slate-600">SRC assessments and recommendations are advisory only. They are not university accreditation, a guarantee of safety, or a substitute for visiting and verifying a property before paying.</p>
      </Container>
    </>
  );
}
