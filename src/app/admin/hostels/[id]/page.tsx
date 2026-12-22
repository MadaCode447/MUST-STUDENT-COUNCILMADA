import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { Flash, Empty } from "@/components/ui";
import { approveHostelInspectionAction, createHostelSurveyPeriodAction, submitHostelInspectionAction, updateHostelComplaintAction, moderateHostelSurveyResponseAction, rejectHostelInspectionAction, updateHostelDetailsAction, scheduleHostelInspectionAction, approveHostelContactAction } from "@/actions/hostels";

export default async function AdminHostelDetail({params,searchParams}:{params:Promise<{id:string}>;searchParams:Promise<{ok?:string;error?:string}>}) {
  const user=await requireUser();
  const {id}=await params, sp=await searchParams;
  if(!["hostel.view","hostel.manage","hostel.register","hostel.inspect","hostel.review","hostel.publish","hostel.survey.analytics","hostel.recommend","hostel.suspend"].some(p=>can(user.role,p as never,user.permissions))) redirect("/admin/hostels");
  const h=await db.hostel.findUnique({where:{id},include:{
    inspections:{orderBy:{createdAt:"desc"},take:20},
    inspectionSchedules:{orderBy:{scheduledAt:"desc"},take:30},
    surveyPeriods:{orderBy:{createdAt:"desc"},take:20,include:{_count:{select:{responses:true}},responses:{where:{moderated:false},orderBy:{createdAt:"desc"},take:500}}},
    complaints:{orderBy:{createdAt:"desc"},take:50},
  }});
  if(!h) notFound();
  const settings=await db.hostelSettings.findUnique({where:{id:"default"}});
  const mayInspect=can(user.role,"hostel.inspect",user.permissions);
  const mayReview=can(user.role,"hostel.review",user.permissions);
  const mayManage=can(user.role,"hostel.manage",user.permissions);
  const inspectors=mayManage?await db.user.findMany({where:{isActive:true,OR:[{role:"SUPER_ADMIN"},{permissions:{has:"hostel.inspect"}}]},select:{id:true,name:true},orderBy:{name:"asc"}}):[];
  const mayAnalytics=can(user.role,"hostel.survey.analytics",user.permissions);
  return <div className="mx-auto max-w-5xl px-4 py-8">
    <Link href="/admin/hostels" className="text-sm font-medium text-must-700 hover:underline">← Back to hostel registrations</Link>
    <h1 className="mt-3 text-2xl font-bold">{h.name}</h1><p className="text-sm text-slate-600">{h.location} · {h.status.replaceAll("_"," ")}</p>
    <div className="mt-4"><Flash ok={sp.ok} error={sp.error}/></div>
    <section className="mt-6 card p-5"><h2 className="text-lg font-semibold">Registration details</h2>
      <p className="mt-2 text-sm">{h.description}</p><p className="mt-2 text-sm">Rent: {h.monthlyRentMin===null?"Not supplied":`MWK ${Number(h.monthlyRentMin).toLocaleString()}`}{h.monthlyRentMax===null?"":` – MWK ${Number(h.monthlyRentMax).toLocaleString()}`}</p>
      <p className="mt-2 text-sm">Contact: {h.contactName??"Not supplied"} · {h.contactPhone??""} · {h.contactEmail??""}</p>
      <p className="mt-2 text-sm">Facilities: {h.facilities.join(", ")||"Not supplied"}</p>
      <p className="mt-2 text-xs text-slate-500">Public contact approval: {h.contactApproved?"Approved":"Not approved"}</p>
      {!h.contactApproved && can(user.role,"hostel.publish",user.permissions) && <form action={approveHostelContactAction} className="mt-3"><input type="hidden" name="hostelId" value={h.id}/><button className="rounded-lg border px-3 py-2 text-sm font-semibold">Approve contact details for public display</button></form>}
    </section>
    {mayManage && <form action={updateHostelDetailsAction} className="mt-6 card grid gap-3 p-5">
      <h2 className="text-lg font-semibold">Update hostel information</h2>
      <input type="hidden" name="hostelId" value={h.id}/>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-sm font-medium">Hostel name<input required name="name" defaultValue={h.name} maxLength={120} className="input mt-1 w-full"/></label>
        <label className="text-sm font-medium">Location<input required name="location" defaultValue={h.location} maxLength={160} className="input mt-1 w-full"/></label>
        <label className="text-sm font-medium">Distance from campus (km)<input name="distanceKm" type="number" min="0" max="500" step="0.1" defaultValue={h.distanceKm??""} className="input mt-1 w-full"/></label>
        <label className="text-sm font-medium">Minimum monthly rent (MWK)<input name="monthlyRentMin" type="number" min="0" step="1" defaultValue={h.monthlyRentMin===null?"":Number(h.monthlyRentMin)} className="input mt-1 w-full"/></label>
        <label className="text-sm font-medium">Maximum monthly rent (MWK)<input name="monthlyRentMax" type="number" min="0" step="1" defaultValue={h.monthlyRentMax===null?"":Number(h.monthlyRentMax)} className="input mt-1 w-full"/></label>
        <label className="text-sm font-medium">Payment arrangements<input name="paymentArrangement" defaultValue={h.paymentArrangement} maxLength={500} className="input mt-1 w-full"/></label>
        <label className="text-sm font-medium">Contact person<input name="contactName" defaultValue={h.contactName??""} maxLength={120} className="input mt-1 w-full"/></label>
        <label className="text-sm font-medium">Contact phone<input name="contactPhone" defaultValue={h.contactPhone??""} maxLength={40} className="input mt-1 w-full"/></label>
        <label className="text-sm font-medium">Contact email<input name="contactEmail" type="email" defaultValue={h.contactEmail??""} className="input mt-1 w-full"/></label>
        {([[ "waterAvailable","Water",h.waterAvailable ],["electricityAvailable","Electricity",h.electricityAvailable],["internetAvailable","Internet",h.internetAvailable]] as const).map(([key,label,value])=><label key={key} className="text-sm font-medium">{label}<select name={key} defaultValue={value===null?"":value?"yes":"no"} className="input mt-1 w-full"><option value="">Not assessed</option><option value="yes">Available</option><option value="no">Not available</option></select></label>)}
      </div>
      <label className="text-sm font-medium">Description<textarea name="description" defaultValue={h.description} maxLength={2500} rows={3} className="input mt-1 w-full"/></label>
      <label className="text-sm font-medium">Room types (comma-separated)<input name="roomTypes" defaultValue={h.roomTypes.join(", ")} className="input mt-1 w-full"/></label>
      <label className="text-sm font-medium">Facilities (comma-separated)<input name="facilities" defaultValue={h.facilities.join(", ")} className="input mt-1 w-full"/></label>
      <label className="text-sm font-medium">Security information<textarea name="securityDetails" defaultValue={h.securityDetails} maxLength={1200} rows={2} className="input mt-1 w-full"/></label>
      <label className="text-sm font-medium">Sanitation information<textarea name="sanitationDetails" defaultValue={h.sanitationDetails} maxLength={1200} rows={2} className="input mt-1 w-full"/></label>
      <label className="text-sm font-medium">Add more hostel photos (JPG/PNG/WebP, 5 MB each)<input type="file" name="photos" accept="image/jpeg,image/png,image/webp" multiple className="input mt-1 w-full"/></label>
      <p className="text-xs text-slate-500">Existing photos are kept. Contact details remain private unless a Super Admin approves publication.</p>
      <button className="w-fit rounded-lg bg-must-600 px-5 py-2.5 font-semibold text-white">Save hostel information</button>
    </form>}
    {mayManage&&<form action={scheduleHostelInspectionAction} className="mt-6 card grid gap-3 p-5">
      <h2 className="text-lg font-semibold">Schedule a physical inspection</h2>
      <input type="hidden" name="hostelId" value={h.id}/>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-sm font-medium">Assign inspector<select required name="inspectorId" defaultValue="" className="input mt-1 w-full"><option value="" disabled>Choose an authorised inspector</option>{inspectors.map(person=><option key={person.id} value={person.id}>{person.name}</option>)}</select></label>
        <label className="text-sm font-medium">Scheduled date and time<input required type="datetime-local" name="scheduledAt" className="input mt-1 w-full"/></label>
      </div>
      <label className="text-sm font-medium">Instructions / notes<textarea name="notes" maxLength={1000} rows={2} className="input mt-1 w-full"/></label>
      <button className="w-fit rounded-lg bg-must-600 px-5 py-2.5 font-semibold text-white">Schedule inspection</button>
    </form>}
    <section className="mt-6 card p-5"><h2 className="text-lg font-semibold">Inspection schedule</h2>
      {h.inspectionSchedules.length===0?<Empty>No inspections have been scheduled.</Empty>:<div className="mt-3 grid gap-2">{h.inspectionSchedules.map(item=><article key={item.id} className="rounded-lg border p-3 text-sm"><div className="flex flex-wrap justify-between gap-2"><strong>{item.scheduledAt.toLocaleString()}</strong><span>{item.status}</span></div><p className="mt-1 text-xs text-slate-500">Assigned inspector: {inspectors.find(person=>person.id===item.inspectorId)?.name??(item.inspectorId===user.id?"You":"Authorised staff member")}</p>{item.notes&&<p className="mt-1">{item.notes}</p>}</article>)}</div>}
    </section>
    {mayInspect && <form action={submitHostelInspectionAction} className="mt-6 card grid gap-4 p-5">
      <h2 className="text-lg font-semibold">Submit an SRC physical inspection</h2><input type="hidden" name="hostelId" value={h.id}/>
      <label className="text-sm font-medium">Scheduled inspection (optional)<select name="scheduleId" defaultValue="" className="input mt-1 w-full"><option value="">Unscheduled / walk-in inspection</option>{h.inspectionSchedules.filter(item=>item.status==="SCHEDULED"&&item.inspectorId===user.id).map(item=><option key={item.id} value={item.id}>{item.scheduledAt.toLocaleString()}</option>)}</select></label>
      <label className="text-sm font-medium">Inspection date<input required type="date" name="inspectedAt" defaultValue={new Date().toISOString().slice(0,10)} className="input mt-1 w-full"/></label>
      <p className="text-sm text-slate-600">Rate each category from 1 (very poor) to 10 (excellent). Weights: security 20%, sanitation 15%, water 15%, electricity 10%, room condition 15%, internet 5%, affordability 10%, management 10%.</p>
      <div className="grid gap-3 sm:grid-cols-2">
        {([["securityScore","Security (20%)"],["sanitationScore","Sanitation and hygiene (15%)"],["waterScore","Water (15%)"],["electricityScore","Electricity (10%)"],["roomConditionScore","Room conditions (15%)"],["internetScore","Internet / connectivity (5%)"],["affordabilityScore","Affordability (10%)"],["managementScore","Management / accessibility (10%)"]] as const).map(([name,label])=><label key={name} className="text-sm font-medium">{label}<select required name={name} defaultValue="" className="input mt-1 w-full"><option value="" disabled>Choose 1–10</option>{Array.from({length:10},(_,n)=>n+1).map(n=><option key={n} value={n}>{n}</option>)}</select></label>)}
      </div>
      <label className="text-sm font-medium">Inspection notes<textarea name="notes" maxLength={3000} rows={4} className="input mt-1 w-full"/></label>
      <label className="text-sm font-medium">Inspection evidence (up to 10 private files, JPG/PNG/WebP/PDF, 5 MB each)<input type="file" name="evidence" multiple accept="image/jpeg,image/png,image/webp,application/pdf" className="input mt-1 w-full"/></label>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="seriousSafetyConcern"/> Serious unresolved safety concern identified</label>
      <p className="text-xs text-slate-500">Submitted inspections remain private until an authorised reviewer approves them. Inspection validity is set to {settings?.inspectionValidityMonths??6} months. Evidence is private and visible only to authorised hostel staff.</p>
      <button className="w-fit rounded-lg bg-must-600 px-5 py-2.5 font-semibold text-white">Submit inspection for review</button>
    </form>}
    {mayReview && <section className="mt-6 card p-5"><h2 className="text-lg font-semibold">Confidential student reports</h2>
      {h.complaints.length===0?<Empty>No confidential reports have been submitted for this hostel.</Empty>:<div className="mt-3 grid gap-3">{h.complaints.map(q=><article key={q.id} className="rounded-lg border p-3">
        <div className="flex flex-wrap justify-between gap-2"><strong>{q.category.replaceAll("_"," ")}</strong><span className="text-xs">{q.status}{q.urgent?" · URGENT":""}</span></div>
        <p className="mt-2 whitespace-pre-wrap text-sm">{q.description}</p><p className="mt-1 text-xs text-slate-500">Submitted {q.createdAt.toLocaleString()} · confidential</p>
        <form action={updateHostelComplaintAction} className="mt-3 grid gap-2 sm:grid-cols-[1fr_2fr_auto]"><input type="hidden" name="complaintId" value={q.id}/><select name="status" defaultValue={q.status==="RECEIVED"?"UNDER_REVIEW":q.status} className="input"><option value="UNDER_REVIEW">Under review</option><option value="ACTION_REQUIRED">Action required</option><option value="RESOLVED">Resolved</option><option value="CLOSED">Closed</option></select><input name="resolutionNote" maxLength={1500} defaultValue={q.resolutionNote??""} placeholder="Internal resolution note" className="input"/><button className="rounded-lg border px-3 py-2 text-sm font-semibold">Update</button></form>
      </article>)}</div>}
    </section>}
    <section className="mt-6 card p-5"><h2 className="text-lg font-semibold">Inspection history</h2>
      {h.inspections.length===0?<Empty>No inspections recorded.</Empty>:<div className="mt-3 grid gap-3">{h.inspections.map(i=><article key={i.id} className="rounded-lg border p-3">
        <div className="flex flex-wrap justify-between gap-2"><strong>{i.inspectedAt.toLocaleDateString()} · {i.status}</strong><span className="text-xs text-slate-500">{i.seriousSafetyConcern?"Safety concern flagged":"No serious safety concern flagged"}</span></div>
        <p className="mt-1 text-sm">{i.notes||"No notes."}</p><p className="mt-1 text-xs text-slate-500">Valid until: {i.validUntil?.toLocaleDateString()??"Not set"}{i.validUntil&&i.validUntil<new Date()?" · EXPIRED — renewal required":""}</p>
        {i.evidenceUrls.length>0&&<div className="mt-2 flex flex-wrap gap-2 text-sm">{i.evidenceUrls.map((key,n)=><a key={key} href={`/api/hostel-evidence/${encodeURIComponent(key)}`} target="_blank" rel="noreferrer" className="font-medium text-must-700 underline">View evidence {n+1}</a>)}</div>}
        {i.status==="SUBMITTED"&&mayReview&&<div className="mt-3 grid gap-2 sm:grid-cols-2"><form action={approveHostelInspectionAction} className="grid gap-2"><input type="hidden" name="inspectionId" value={i.id}/><input name="reviewNote" maxLength={1500} placeholder="Approval note (optional)" className="input"/><button className="w-fit rounded-lg border px-3 py-2 text-sm font-semibold">Approve inspection</button></form><form action={rejectHostelInspectionAction} className="grid gap-2"><input type="hidden" name="inspectionId" value={i.id}/><input required minLength={5} name="reviewNote" maxLength={1500} placeholder="Reason for rejection (required)" className="input"/><button className="w-fit rounded-lg border border-red-300 px-3 py-2 text-sm font-semibold text-red-700">Reject inspection</button></form></div>}
      </article>)}</div>}
    </section>
    {mayManage&&<form action={createHostelSurveyPeriodAction} className="mt-6 card grid gap-3 p-5">
      <h2 className="text-lg font-semibold">Open a student survey period</h2><input type="hidden" name="hostelId" value={h.id}/>
      <label className="text-sm font-medium">Survey title<input name="title" maxLength={120} defaultValue="Student hostel experience survey" className="input mt-1 w-full"/></label>
      <div className="grid gap-3 sm:grid-cols-3"><label className="text-sm font-medium">Opens<input required type="datetime-local" name="opensAt" className="input mt-1 w-full"/></label><label className="text-sm font-medium">Closes<input required type="datetime-local" name="closesAt" className="input mt-1 w-full"/></label><label className="text-sm font-medium">Minimum responses<input required type="number" min="3" max="500" name="minResponses" defaultValue={settings?.minSurveyResponses??5} className="input mt-1 w-full"/></label></div>
      <button className="w-fit rounded-lg bg-must-600 px-5 py-2.5 font-semibold text-white">Create student survey</button>
    </form>}
    <section className="mt-6 card p-5"><h2 className="text-lg font-semibold">Student survey periods</h2>
      {h.surveyPeriods.length===0?<Empty>No survey periods created.</Empty>:<div className="mt-3 grid gap-2">{h.surveyPeriods.map(p=><div key={p.id} className="flex flex-wrap justify-between gap-2 rounded-lg border p-3 text-sm"><div><strong>{p.title}</strong><p className="text-xs text-slate-500">{p.opensAt.toLocaleString()} – {p.closesAt.toLocaleString()}</p></div><span>{p.status} · {p._count.responses} responses (minimum {p.minResponses})</span></div>)}
        {mayAnalytics && h.surveyPeriods.map(p=><article key={p.id+"-summary"} className="rounded-lg border border-must-200 bg-slate-50 p-3 text-sm"><strong>{p.title} — aggregate results</strong><p className="mt-1 text-xs text-slate-500">{p._count.responses} submitted responses · {p.responses.length} latest eligible responses shown for analytics · minimum {p.minResponses}</p>{p.responses.length>0&&<div className="mt-2 grid grid-cols-2 gap-2 md:grid-cols-5">{([[ "security","Security" ],[ "cleanliness","Cleanliness" ],[ "water","Water" ],[ "electricity","Electricity" ],[ "bathrooms","Bathrooms" ],[ "roomCondition","Room conditions" ],[ "internet","Internet" ],[ "affordability","Affordability" ],[ "management","Management" ],[ "recommend","Recommend" ]] as const).map(([key,label])=><p key={key}><strong>{(p.responses.reduce((sum,response)=>sum+response[key],0)/p.responses.length).toFixed(2)}/5</strong><br/><span className="text-xs text-slate-500">{label}</span></p>)}</div>}</article>)}
        {mayAnalytics && h.surveyPeriods.flatMap(p=>p.responses.map(r=><article key={r.id} className="rounded-lg border p-3 text-sm"><div className="flex justify-between gap-2"><strong>Anonymous student feedback</strong><span className="text-xs text-slate-500">{r.createdAt.toLocaleDateString()}</span></div><p className="mt-2">Ratings average: {((r.security+r.cleanliness+r.water+r.electricity+r.bathrooms+r.roomCondition+r.internet+r.affordability+r.management+r.recommend)/10).toFixed(1)} / 5</p>{r.feedback&&<p className="mt-2 whitespace-pre-wrap">{r.feedback}</p>}<form action={moderateHostelSurveyResponseAction} className="mt-2"><input type="hidden" name="responseId" value={r.id}/><button className="rounded-lg border px-3 py-1.5 text-xs font-semibold">Hide from public scores</button></form></article>))}
      </div>}
    </section>
  </div>;
}
