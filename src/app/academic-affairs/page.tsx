import Link from "next/link";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { submitAcademicCaseAction } from "@/actions/academic-affairs";
import { Container, Flash } from "@/components/ui";
import { FileField } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";

export const metadata={title:"Academic Affairs | MUST Student Council"};
export default async function AcademicAffairs({searchParams}:{searchParams:Promise<{ok?:string;error?:string}>}){
 const user=await requireUser(),q=await searchParams;
 const [categories,settings]=await Promise.all([db.academicCategory.findMany({where:{isActive:true},orderBy:{sortOrder:"asc"}}),db.academicSettings.findUnique({where:{id:"default"}})]);
 return <Container>
  <div className="mb-6"><Link href="/dashboard" className="text-sm text-must-700 hover:underline">← My dashboard</Link>
   <p className="mt-3 text-xs font-semibold uppercase tracking-wider text-must-700">Student Services</p>
   <h1 className="mt-1 text-3xl font-bold">Academic Affairs &amp; Student Academic Support</h1>
   <p className="mt-2 max-w-3xl text-slate-600">Report missing grades, examination concerns, SUPs, carry-over modules and other academic challenges. The SRC will represent you and follow up with the relevant university office. Official academic records can only be changed by authorised university offices.</p>
  </div>
  <Flash {...q}/>
  {settings?.enabled===false?<div className="card mt-4"><h2 className="font-semibold">Reporting temporarily unavailable</h2><p className="mt-2 text-sm text-slate-600">The Academic Affairs Directorate has temporarily paused new submissions. You can still view reports already submitted.</p><Link href="/my-academic-reports" className="btn mt-3 inline-flex">My Academic Reports</Link></div>:<div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
   <form action={submitAcademicCaseAction} className="card grid gap-4">
    <h2 className="text-xl font-semibold">Submit an academic report</h2>
    <div className="grid gap-3 sm:grid-cols-2">
     <label className="text-sm">Full name<input className="input mt-1" value={user.name} readOnly /></label>
     <label className="text-sm">Registration number<input className="input mt-1" value={user.regNumber??"Not provided"} readOnly /></label>
     <label className="text-sm">Email address<input className="input mt-1" value={user.email} readOnly /></label>
     <label className="text-sm">Programme<input className="input mt-1" value={user.programme??"Not provided"} readOnly /></label>
     <label className="text-sm">Year of study<input className="input mt-1" value={user.yearOfStudy??"Not provided"} readOnly /></label>
    </div>
    <label className="text-sm font-medium">Academic issue category *<select className="input mt-1" name="categoryId" required defaultValue=""><option value="" disabled>Select a category</option>{categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
    <div className="grid gap-3 sm:grid-cols-2">
     <label className="text-sm">Course/module name<input name="moduleName" className="input mt-1" maxLength={120} /></label>
     <label className="text-sm">Course/module code<input name="moduleCode" className="input mt-1" maxLength={40} /></label>
     <label className="text-sm">Academic year or semester<input name="academicPeriod" className="input mt-1" placeholder="e.g. 2026/2027, Semester 1" maxLength={80}/></label>
     <label className="text-sm">Examination period (if applicable)<input name="examinationPeriod" className="input mt-1" maxLength={100}/></label>
     <label className="text-sm sm:col-span-2">Date first noticed (if applicable)<input name="firstNoticedAt" type="date" className="input mt-1"/></label>
    </div>
    <label className="text-sm font-medium">Describe the academic problem *<textarea name="description" required minLength={20} maxLength={4000} rows={6} className="input mt-1" placeholder="Explain what happened, what you expected, and any steps already taken."/></label>
    <FileField label="Supporting document or screenshot (optional; PDF or image)" name="evidence" accept="image/jpeg,image/png,image/webp,application/pdf"/>
    <p className="text-xs text-slate-500">Your report is visible to authorised Academic Affairs staff. Do not upload passwords or unrelated sensitive information.</p>
    <div><SubmitButton pendingText="Submitting…">Submit academic report</SubmitButton></div>
   </form>
   <aside className="space-y-4">
    <div className="card"><h2 className="font-semibold">What happens next?</h2><ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-slate-600"><li>You receive a unique case reference.</li><li>Academic Affairs reviews the information.</li><li>The directorate follows up with the relevant university office when needed.</li><li>You can track responses and status updates online.</li></ol></div>
    <div className="card"><h2 className="font-semibold">Already submitted?</h2><p className="mt-2 text-sm text-slate-600">Check the status of your existing academic reports.</p><Link href="/my-academic-reports" className="btn mt-3 inline-flex">My Academic Reports</Link></div>
    <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"><b>Important:</b> SRC follows up and represents students. It does not directly change grades or official academic records.</div>
   </aside>
  </div>}
 </Container>;
}
