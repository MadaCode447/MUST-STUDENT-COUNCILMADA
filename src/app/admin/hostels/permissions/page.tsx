import Link from "next/link";
import { requirePermission, requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { Flash, Empty } from "@/components/ui";
import { setHostelPermissionsAction } from "@/actions/hostels";

const options = [
  ["hostel.view","View hostel directory and records"],
  ["hostel.manage","Manage hostels, surveys and settings"],
  ["hostel.register","Register hostels"],
  ["hostel.inspect","Conduct physical inspections"],
  ["hostel.review","Review inspections and confidential reports"],
  ["hostel.publish","Approve and publish hostel listings"],
  ["hostel.survey.analytics","View survey analytics"],
  ["hostel.recommend","Manage recommendations"],
  ["hostel.suspend","Suspend hostel listings"],
] as const;

export default async function HostelPermissionsPage({searchParams}:{searchParams:Promise<{ok?:string;error?:string}>}) {
  const actor=await requirePermission("users.manage");
  if(actor.role!=="SUPER_ADMIN") return null;
  const sp=await searchParams;
  const staff=await db.user.findMany({where:{isActive:true,role:{not:"STUDENT"}},orderBy:{name:"asc"},select:{id:true,name:true,email:true,role:true,permissions:true}});
  return <div className="mx-auto max-w-5xl px-4 py-8">
    <Link href="/admin/hostels" className="text-sm font-medium text-must-700 hover:underline">← Back to Hostel Assessment</Link>
    <h1 className="mt-3 text-2xl font-bold">Individual hostel permissions</h1>
    <p className="mt-1 text-sm text-slate-600">Assign only the hostel tasks each staff member needs. These grants do not give access to other welfare or academic records.</p>
    <div className="mt-4"><Flash ok={sp.ok} error={sp.error}/></div>
    {staff.length===0?<Empty>No active staff accounts were found.</Empty>:<div className="mt-5 grid gap-4">
      {staff.map(person=><form key={person.id} action={setHostelPermissionsAction} className="card p-5">
        <input type="hidden" name="userId" value={person.id}/>
        <div className="flex flex-wrap justify-between gap-2"><div><h2 className="font-semibold">{person.name}</h2><p className="text-xs text-slate-500">{person.email} · {person.role.replaceAll("_"," ")}</p></div><span className="text-xs text-slate-500">{person.permissions.filter(p=>p.startsWith("hostel.")).length} custom hostel grants</span></div>
        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          {options.map(([value,label])=><label key={value} className="flex items-start gap-2 text-sm"><input type="checkbox" name="permissions" value={value} defaultChecked={person.permissions.includes(value)} className="mt-1"/><span>{label}</span></label>)}
        </div>
        <button className="mt-4 rounded-lg bg-must-600 px-4 py-2 text-sm font-semibold text-white">Save permissions</button>
      </form>)}
    </div>}
  </div>;
}
