import Link from "next/link";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { Flash, Empty } from "@/components/ui";
import { registerHostelAction, publishHostelAction, suspendHostelAction, updateHostelSettingsAction, updateHostelRegistrationFeeAction } from "@/actions/hostels";
import { deleteHostelAction } from "@/actions/hostel-delete";

export const metadata = { title: "Hostel Assessment | Admin" };

export default async function AdminHostels({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const user = await requireUser();
  const allowed = ["hostel.view","hostel.manage","hostel.register","hostel.inspect","hostel.review","hostel.publish","hostel.survey.analytics","hostel.recommend","hostel.suspend"].some((p) => can(user.role, p as never, user.permissions));
  if (!allowed) redirect("/dashboard?error=You%20do%20not%20have%20permission%20for%20hostel%20management.");
  const sp = await searchParams;
  const now = new Date();
  const in30d = new Date(now.getTime() + 30 * 24 * 3600_000);
  const [hostels, settings, totalHostels, pendingInspections, approvedInspections, expiringInspections, expiredInspections, totalResponses] = await Promise.all([
    db.hostel.findMany({ include: { registrationPayments: { orderBy: { createdAt: "desc" }, take: 1 } }, orderBy: [{ status: "asc" }, { createdAt: "desc" }], take: 100 }),
    db.hostelSettings.findUnique({ where: { id: "default" } }),
    db.hostel.count(),
    db.hostelInspection.count({ where: { status: "SUBMITTED" } }),
    db.hostelInspection.count({ where: { status: "APPROVED" } }),
    db.hostelInspection.count({ where: { status: "APPROVED", validUntil: { gt: now, lte: in30d } } }),
    db.hostelInspection.count({ where: { status: "APPROVED", validUntil: { lt: now } } }),
    db.hostelSurveyResponse.count(),
  ]);
  const mayRegister = can(user.role, "hostel.register", user.permissions);
  const mayPublish = can(user.role, "hostel.publish", user.permissions);
  const mayDelete = can(user.role, "hostel.manage", user.permissions);
  return <div className="mx-auto max-w-6xl px-4 py-8">
    <Link href="/admin" className="text-sm font-medium text-must-700 hover:underline">← Admin dashboard</Link>
    <h1 className="mt-3 text-2xl font-bold">Hostel Assessment &amp; Accommodation Guide</h1>
    {user.role === "SUPER_ADMIN" && <div className="mt-2 flex flex-wrap gap-4 text-sm"><Link href="/admin/hostels/directorate" className="font-semibold text-must-700 underline">Manage Hostel Assessment Directorate</Link><Link href="/admin/hostels/permissions" className="font-semibold text-must-700 underline">Manage individual hostel permissions</Link></div>}
    <p className="mt-1 text-sm text-slate-600">Register and review accommodation providers used by MUST students. A registration is private until it is approved and published.</p>
    <div className="mt-4"><Flash ok={sp.ok} error={sp.error}/></div>
    <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-2 xl:grid-cols-6"><div className="card p-4"><p className="text-xs text-slate-500">Registered hostels</p><p className="text-2xl font-bold">{totalHostels}</p></div><div className="card p-4"><p className="text-xs text-slate-500">Inspections awaiting review</p><p className="text-2xl font-bold">{pendingInspections}</p></div><div className="card p-4"><p className="text-xs text-slate-500">Approved inspections</p><p className="text-2xl font-bold">{approvedInspections}</p></div><div className="card p-4"><p className="text-xs text-slate-500">Expiring in 30 days</p><p className="text-2xl font-bold">{expiringInspections}</p></div><div className="card p-4"><p className="text-xs text-slate-500">Expired inspections</p><p className="text-2xl font-bold">{expiredInspections}</p></div><div className="card p-4"><p className="text-xs text-slate-500">Student survey responses</p><p className="text-2xl font-bold">{totalResponses}</p></div></div>
    <section className="mt-6 card p-5">
      <h2 className="text-lg font-semibold">Hostel registrations</h2>
      {hostels.length===0 ? <Empty>No hostels have been registered yet.</Empty> : <div className="mt-4 grid gap-3">
        {hostels.map(h=><article key={h.id} className="rounded-xl border border-slate-200 p-4">
          <div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="font-semibold"><Link href={`/admin/hostels/${h.id}`} className="text-must-700 hover:underline">{h.name}</Link></h3><p className="text-sm text-slate-600">{h.location}</p><p className="mt-1 text-xs text-slate-500">Status: {h.status.replaceAll("_"," ")}</p>{h.registrationPayments[0] && <span className="ml-2">· Fee: {h.registrationPayments[0].status}</span>}</div>
            {h.status!=="ACTIVE" && h.status!=="SUSPENDED" && h.status!=="ARCHIVED" && mayPublish && <form action={publishHostelAction} className="grid gap-2"><input type="hidden" name="id" value={h.id}/><label className="flex items-center gap-2 text-xs"><input type="checkbox" name="approveContact"/> Publish contact details</label><button className="rounded-lg bg-must-600 px-3 py-2 text-sm font-semibold text-white">Approve &amp; publish</button></form>}
            {h.status==="ACTIVE" && can(user.role,"hostel.suspend",user.permissions) && <form action={suspendHostelAction} className="flex gap-2"><input type="hidden" name="id" value={h.id}/><input name="reason" placeholder="Reason for suspension" className="input max-w-48"/><button className="rounded-lg border border-red-300 px-3 py-2 text-xs font-semibold text-red-700">Suspend</button></form>}
          </div>
          {mayDelete && <form action={deleteHostelAction} className="mt-3 flex flex-wrap items-end gap-2 border-t border-slate-100 pt-3"><input type="hidden" name="hostelId" value={h.id}/><label className="text-xs text-slate-600">Type DELETE to confirm permanent removal<input required pattern="DELETE" title="Type DELETE exactly" name="confirmation" className="input mt-1 block w-40" placeholder="DELETE"/></label><button className="rounded-lg border border-red-300 px-3 py-2 text-xs font-semibold text-red-700">Delete hostel</button></form>}
          <p className="mt-2 text-sm">{h.description}</p>
          <p className="mt-2 text-xs text-slate-500">Rent: {h.monthlyRentMin===null?"Not provided":`MWK ${Number(h.monthlyRentMin).toLocaleString()}`} · Submitted {h.createdAt.toLocaleDateString()}</p>
        </article>)}
      </div>}
    </section>
    {user.role === "SUPER_ADMIN" && <form action={updateHostelRegistrationFeeAction} className="mt-6 card grid gap-3 p-5">
      <h2 className="text-lg font-semibold">Annual hostel registration fee</h2>
      <p className="text-sm text-slate-600">One fixed fee per hostel, valid for 12 months. Enable public registration only after the amount and scheme have been approved by the relevant MUST authorities.</p>
      <label className="text-sm font-medium">Annual fee (MWK)<input required type="number" min="500" max="5000000" step="1" name="registrationFee" defaultValue={settings ? Number(settings.registrationFee) : 0} className="input mt-1 block w-full max-w-xs"/></label>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="registrationFeeEnabled" defaultChecked={settings?.registrationFeeEnabled ?? false}/> Enable public paid hostel registration</label>
      <button className="w-fit rounded-lg bg-must-600 px-4 py-2 text-sm font-semibold text-white">Save registration fee settings</button>
    </form>}
    {can(user.role,"hostel.recommend",user.permissions) && <form action={updateHostelSettingsAction} className="mt-8 card grid gap-3 p-5">
      <h2 className="text-lg font-semibold">Assessment settings</h2>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <label className="text-sm font-medium">Inspection validity (months)<input type="number" min="1" max="24" name="inspectionValidityMonths" defaultValue={settings?.inspectionValidityMonths??6} className="input mt-1 w-full"/></label>
        <label className="text-sm font-medium">Minimum survey responses<input type="number" min="3" max="500" name="minSurveyResponses" defaultValue={settings?.minSurveyResponses??5} className="input mt-1 w-full"/></label>
        <label className="text-sm font-medium">Highly recommended score<input type="number" min="1" max="100" name="highlyRecommendedThreshold" defaultValue={settings?.highlyRecommendedThreshold??85} className="input mt-1 w-full"/></label>
        <label className="text-sm font-medium">Recommended score<input type="number" min="1" max="99" name="recommendedThreshold" defaultValue={settings?.recommendedThreshold??70} className="input mt-1 w-full"/></label>
        <label className="text-sm font-medium">Conditional score<input type="number" min="0" max="98" name="conditionalThreshold" defaultValue={settings?.conditionalThreshold??50} className="input mt-1 w-full"/></label>
      </div>
      <button className="w-fit rounded-lg bg-must-600 px-4 py-2 text-sm font-semibold text-white">Save settings</button>
    </form>}
    {mayRegister && <form action={registerHostelAction} encType="multipart/form-data" className="mt-8 card grid gap-4 p-5">
      <h2 className="text-lg font-semibold">Register a hostel</h2>
      <p className="text-sm text-slate-600">This form records accommodation information. SRC inspection scores and student ratings are added separately and cannot be entered by the hostel owner.</p>
      <div className="grid gap-3 md:grid-cols-2">
        <label className="text-sm font-medium">Hostel name<input required name="name" minLength={3} maxLength={120} className="input mt-1 w-full"/></label>
        <label className="text-sm font-medium">Location / area<input required name="location" maxLength={160} placeholder="e.g. Thyolo, Goliati, Luchenza" className="input mt-1 w-full"/></label>
        <label className="text-sm font-medium">Distance from campus (km)<input name="distanceKm" type="number" min="0" step="0.1" className="input mt-1 w-full"/></label>
        <label className="text-sm font-medium">Minimum monthly rent (MWK)<input name="monthlyRentMin" type="number" min="0" step="1" className="input mt-1 w-full"/></label>
        <label className="text-sm font-medium">Maximum monthly rent (MWK)<input name="monthlyRentMax" type="number" min="0" step="1" className="input mt-1 w-full"/></label>
        <label className="text-sm font-medium">Payment arrangements<input name="paymentArrangement" maxLength={500} placeholder="Monthly, termly, deposit..." className="input mt-1 w-full"/></label>
        <label className="text-sm font-medium">Contact person<input name="contactName" maxLength={120} className="input mt-1 w-full"/></label>
        <label className="text-sm font-medium">Contact phone<input name="contactPhone" maxLength={40} className="input mt-1 w-full"/></label>
        <label className="text-sm font-medium">Contact email<input name="contactEmail" type="email" className="input mt-1 w-full"/></label>
        <label className="text-sm font-medium">Water availability<select name="waterAvailable" className="input mt-1 w-full"><option value="">Not yet verified</option><option value="yes">Available</option><option value="no">Not available</option></select></label>
        <label className="text-sm font-medium">Electricity availability<select name="electricityAvailable" className="input mt-1 w-full"><option value="">Not yet verified</option><option value="yes">Available</option><option value="no">Not available</option></select></label>
        <label className="text-sm font-medium">Internet availability<select name="internetAvailable" className="input mt-1 w-full"><option value="">Not yet verified</option><option value="yes">Available</option><option value="no">Not available</option></select></label>
      </div>
      <label className="text-sm font-medium">Description<textarea name="description" maxLength={2500} rows={3} className="input mt-1 w-full"/></label>
      <label className="text-sm font-medium">Hostel photos (up to 6, JPG/PNG/WebP, 5 MB each)<input type="file" name="photos" accept="image/jpeg,image/png,image/webp" multiple className="input mt-1 w-full"/></label>
      <label className="text-sm font-medium">Room types (comma-separated)<input name="roomTypes" className="input mt-1 w-full" placeholder="Single, shared, self-contained"/></label>
      <label className="text-sm font-medium">Facilities (comma-separated)<input name="facilities" className="input mt-1 w-full" placeholder="Kitchen, laundry, study area"/></label>
      <label className="text-sm font-medium">Security information<textarea name="securityDetails" maxLength={1200} rows={2} className="input mt-1 w-full"/></label>
      <label className="text-sm font-medium">Sanitation information<textarea name="sanitationDetails" maxLength={1200} rows={2} className="input mt-1 w-full"/></label>
      <p className="text-xs text-slate-500">Contact details remain hidden from the public until explicitly approved. Photos can be added in a later registration update.</p>
      <button className="w-fit rounded-lg bg-must-600 px-5 py-2.5 font-semibold text-white">Submit hostel for verification</button>
    </form>}
  </div>;
}
