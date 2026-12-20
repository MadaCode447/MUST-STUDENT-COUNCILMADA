import Link from "next/link";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { Container, Flash } from "@/components/ui";
import { fmtDate } from "@/lib/utils";
export const metadata={title:"Academic Affairs | Admin"};
const labels:Record<string,string>={SUBMITTED:"Submitted",RECEIVED:"Received",UNDER_REVIEW:"Under Review",FOLLOW_UP:"Follow-up in Progress",AWAITING_STUDENT:"Awaiting Student Response",ESCALATED:"Escalated",RESOLVED:"Resolved",CLOSED:"Closed"};
export default async function AdminAcademicAffairs({searchParams}:{searchParams:Promise<{q?:string;status?:string;category?:string;ok?:string;error?:string}>}){
 const user=await requirePermission("academic.review");const sp=await searchParams,term=sp.q?.trim();
 const scope=user.role==="ACADEMIC_AFFAIRS_OFFICER"?{assignedToId:user.id}:{};
 const where={...scope,...(sp.status?{status:sp.status as any}:{}),...(sp.category?{categoryId:sp.category}:{}),...(term?{OR:[{reference:{contains:term,mode:"insensitive" as const}},{registrationNumber:{contains:term,mode:"insensitive" as const}},{studentName:{contains:term,mode:"insensitive" as const}}]}:{})};
 const [cases,total,open,resolved,categories]=await Promise.all([
  db.academicCase.findMany({where,orderBy:{createdAt:"desc"},take:100}),
  db.academicCase.count({where:scope}),db.academicCase.count({where:{...scope,status:{notIn:["RESOLVED","CLOSED"]}}}),db.academicCase.count({where:{...scope,status:"RESOLVED"}}),
  db.academicCategory.findMany({orderBy:{sortOrder:"asc"}})
 ]);
 return <div><div className="flex flex-wrap items-center justify-between gap-2"><h1 className="text-2xl font-bold">Academic Affairs reports</h1>{can(user.role,"academic.manage")&&<Link href="/admin/academic-affairs/settings" className="btn btn-ghost">Settings</Link>}</div><p className="mt-1 text-sm text-slate-600">Review and follow up student academic concerns. This dashboard is separate from Accommodation &amp; Welfare.</p><div className="mt-4"><Flash {...sp}/></div>
 <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3"><div className="card"><p className="text-xs text-slate-500">All reports</p><p className="text-2xl font-bold">{total}</p></div><div className="card"><p className="text-xs text-slate-500">Open cases</p><p className="text-2xl font-bold">{open}</p></div><div className="card"><p className="text-xs text-slate-500">Resolved</p><p className="text-2xl font-bold">{resolved}</p></div></div>
 <form className="card my-5 grid gap-3 sm:grid-cols-3"><label className="text-sm">Search student, registration or reference<input name="q" defaultValue={sp.q??""} className="input mt-1" placeholder="MUST-ACA-…"/></label><label className="text-sm">Category<select name="category" defaultValue={sp.category??""} className="input mt-1"><option value="">All categories</option>{categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label><label className="text-sm">Status<select name="status" defaultValue={sp.status??""} className="input mt-1"><option value="">All statuses</option>{Object.entries(labels).map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label><div className="flex gap-2 sm:col-span-3"><button className="btn">Apply filters</button><Link href="/admin/academic-affairs" className="btn btn-ghost">Clear</Link></div></form>
 <p className="mb-2 text-xs text-slate-500">Showing {cases.length} of {await db.academicCase.count({where})} matching reports (maximum 100).</p>
 <div className="card overflow-x-auto !p-0"><table className="w-full min-w-[760px]"><thead><tr><th className="th">Reference</th><th className="th">Student</th><th className="th">Issue</th><th className="th">Status</th><th className="th">Submitted</th></tr></thead><tbody>{cases.map(c=><tr key={c.id} className="border-t border-slate-100"><td className="td"><Link href={`/admin/academic-affairs/${c.id}`} className="font-mono text-sm text-must-700 hover:underline">{c.reference}</Link></td><td className="td">{c.studentName}<br/><span className="text-xs text-slate-500">{c.registrationNumber}</span></td><td className="td">{c.categoryName}</td><td className="td">{labels[c.status]??c.status}</td><td className="td">{fmtDate(c.createdAt)}</td></tr>)}</tbody></table>{cases.length===0&&<p className="p-8 text-center text-sm text-slate-500">No matching academic reports.</p>}</div>
 </div>;
}
