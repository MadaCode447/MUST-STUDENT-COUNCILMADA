import Link from "next/link";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { Container, Empty, Flash } from "@/components/ui";
import { fmtDate } from "@/lib/utils";
export const metadata={title:"My Academic Reports"};
const labels:Record<string,string>={SUBMITTED:"Submitted",RECEIVED:"Received by Academic Affairs",UNDER_REVIEW:"Under Review",FOLLOW_UP:"Follow-up in Progress",AWAITING_STUDENT:"Awaiting Student Response",ESCALATED:"Escalated to Relevant University Office",RESOLVED:"Resolved",CLOSED:"Closed"};
export default async function MyAcademicReports({searchParams}:{searchParams:Promise<{ok?:string;error?:string}>}){
 const user=await requireUser(),q=await searchParams;
 const cases=await db.academicCase.findMany({where:{studentId:user.id},orderBy:{createdAt:"desc"},take:100});
 return <Container><Link href="/dashboard" className="text-sm text-must-700 hover:underline">← My dashboard</Link><h1 className="mt-3 text-3xl font-bold">My Academic Reports</h1><p className="mt-2 text-slate-600">Track your reports and read responses from the Academic Affairs Directorate.</p><div className="mt-4"><Flash {...q}/></div>
 <div className="mt-5 space-y-3">{cases.length===0?<Empty>You have not submitted an academic report yet. <Link href="/academic-affairs" className="text-must-700 underline">Submit a report</Link>.</Empty>:cases.map(c=><Link key={c.id} href={`/my-academic-reports/${c.id}`} className="card block hover:shadow-md"><div className="flex flex-wrap items-center justify-between gap-2"><b>{c.categoryName}</b><span className="badge">{labels[c.status]??c.status}</span></div><p className="mt-2 font-mono text-sm text-must-700">{c.reference}</p><p className="mt-1 text-sm text-slate-600">{c.description.slice(0,180)}{c.description.length>180?"…":""}</p><p className="mt-2 text-xs text-slate-500">Submitted {fmtDate(c.createdAt)}</p></Link>)}</div>
 </Container>;
}
