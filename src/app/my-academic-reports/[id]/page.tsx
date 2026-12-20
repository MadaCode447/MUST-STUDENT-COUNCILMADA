import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { addAcademicStudentInfoAction } from "@/actions/academic-affairs";
import { Container, Flash } from "@/components/ui";
import { FileField } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { fmtDateTime } from "@/lib/utils";
export const metadata={title:"Academic report details"};
const labels:Record<string,string>={SUBMITTED:"Submitted",RECEIVED:"Received by Academic Affairs",UNDER_REVIEW:"Under Review",FOLLOW_UP:"Follow-up in Progress",AWAITING_STUDENT:"Awaiting Student Response",ESCALATED:"Escalated to Relevant University Office",RESOLVED:"Resolved",CLOSED:"Closed"};
export default async function AcademicReportDetail({params,searchParams}:{params:Promise<{id:string}>;searchParams:Promise<{ok?:string;error?:string}>}){
 const user=await requireUser(),{id}=await params,q=await searchParams;
 const item=await db.academicCase.findFirst({where:{id,studentId:user.id},include:{updates:{where:{visibleToStudent:true},orderBy:{createdAt:"asc"}},followUps:{orderBy:{followedUpAt:"desc"}}}});
 if(!item)notFound();
 return <Container><Link href="/my-academic-reports" className="text-sm text-must-700 hover:underline">← My Academic Reports</Link><div className="mt-4"><Flash {...q}/></div><div className="card mt-4"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs uppercase tracking-wide text-slate-500">Case reference</p><h1 className="mt-1 font-mono text-xl font-bold">{item.reference}</h1></div><span className="badge">{labels[item.status]??item.status}</span></div><h2 className="mt-5 text-lg font-semibold">{item.categoryName}</h2><p className="mt-2 whitespace-pre-wrap text-sm">{item.description}</p><dl className="mt-4 grid gap-2 text-sm sm:grid-cols-2"><div><dt className="text-slate-500">Module</dt><dd>{item.moduleName||"Not provided"} {item.moduleCode?(`(${item.moduleCode})`):""}</dd></div><div><dt className="text-slate-500">Academic period</dt><dd>{item.academicPeriod||"Not provided"}</dd></div><div><dt className="text-slate-500">Submitted</dt><dd>{fmtDateTime(item.createdAt)}</dd></div></dl>{item.evidenceUrl&&<p className="mt-3 text-sm"><a className="text-must-700 underline" href={`/api/academic-files/${item.id}`} target="_blank" rel="noreferrer">View submitted attachment</a></p>}</div>
 <section className="mt-6"><h2 className="text-xl font-bold">Case history and responses</h2><div className="mt-3 space-y-3">{item.updates.map(u=><article key={u.id} className="card"><p className="text-xs text-slate-500">{u.kind.replaceAll("_"," ")} · {fmtDateTime(u.createdAt)}</p><p className="mt-2 whitespace-pre-wrap text-sm">{u.message}</p>{u.attachmentUrl&&<a href={`/api/academic-files/${item.id}?update=${u.id}`} target="_blank" rel="noreferrer" className="mt-2 inline-block text-sm text-must-700 underline">View attachment</a>}</article>)}</div></section>
 <section className="mt-6"><h2 className="text-xl font-bold">Follow-up history</h2><div className="mt-3 space-y-3">{item.followUps.length===0?<p className="text-sm text-slate-500">No university follow-ups have been recorded yet.</p>:item.followUps.map(f=><article key={f.id} className="card text-sm"><b>{f.officeContacted}</b><p className="text-xs text-slate-500">{fmtDateTime(f.followedUpAt)}</p><p className="mt-2">{f.actionTaken}</p></article>)}</div></section>
 {item.status!=="CLOSED"&&<form action={addAcademicStudentInfoAction} className="card mt-6 grid gap-3"><h2 className="font-semibold">Provide additional information</h2><input type="hidden" name="id" value={item.id}/><label className="text-sm">Message<textarea name="message" required minLength={5} maxLength={3000} rows={4} className="input mt-1"/></label><FileField label="Additional document or screenshot (optional)" name="evidence" accept="image/jpeg,image/png,image/webp,application/pdf"/><div><SubmitButton>Send information</SubmitButton></div></form>}
 </Container>;
}
