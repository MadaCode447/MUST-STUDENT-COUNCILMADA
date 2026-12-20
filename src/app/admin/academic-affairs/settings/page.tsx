import Link from "next/link";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { saveAcademicCategoryAction,setAcademicServiceAction } from "@/actions/academic-affairs";
import { Flash } from "@/components/ui";
export const metadata={title:"Academic Affairs settings"};
export default async function AcademicSettingsPage({searchParams}:{searchParams:Promise<{ok?:string;error?:string}>}){
 await requirePermission("academic.manage");const q=await searchParams;
 const [settings,categories]=await Promise.all([db.academicSettings.findUnique({where:{id:"default"}}),db.academicCategory.findMany({orderBy:{sortOrder:"asc"}})]);
 return <div><Link href="/admin/academic-affairs" className="text-sm text-must-700 hover:underline">← Academic Affairs</Link><h1 className="mt-3 text-2xl font-bold">Academic Affairs configuration</h1><div className="mt-4"><Flash {...q}/></div>
 <section className="card mt-4"><h2 className="font-semibold">Reporting service</h2><form action={setAcademicServiceAction} className="mt-3 flex flex-wrap items-center gap-3"><label className="flex items-center gap-2 text-sm"><input type="checkbox" name="enabled" defaultChecked={settings?.enabled??true}/> Academic Affairs reporting is active</label><button className="btn">Save service status</button></form></section>
 <section className="card mt-4"><h2 className="font-semibold">Add reporting category</h2><form action={saveAcademicCategoryAction} className="mt-3 grid gap-3 sm:grid-cols-[1fr_120px_auto]"><label className="text-sm">Category name<input name="name" required minLength={3} maxLength={120} className="input mt-1"/></label><label className="text-sm">Display order<input name="sortOrder" type="number" defaultValue="100" className="input mt-1"/></label><div className="self-end"><button className="btn">Add category</button></div></form></section>
 <section className="card mt-4"><h2 className="font-semibold">Manage categories</h2><div className="mt-3 space-y-3">{categories.map(c=><form key={c.id} action={saveAcademicCategoryAction} className="grid gap-2 border-t border-slate-100 pt-3 sm:grid-cols-[1fr_90px_100px_auto]"><input type="hidden" name="id" value={c.id}/><label className="text-sm">Category<input name="name" defaultValue={c.name} required className="input mt-1"/></label><label className="text-sm">Order<input name="sortOrder" type="number" defaultValue={c.sortOrder} className="input mt-1"/></label><label className="flex items-center gap-2 self-end pb-2 text-sm"><input type="checkbox" name="isActive" defaultChecked={c.isActive}/> Active</label><div className="self-end"><button className="btn btn-sm">Save</button></div></form>)}</div></section>
 <section className="card mt-4"><h2 className="font-semibold">Director and officer assignments</h2><p className="mt-2 text-sm text-slate-600">A Super Administrator can assign or replace the director and officers under <Link href="/admin/users" className="text-must-700 underline">Students &amp; roles</Link>. Select Academic Affairs Director or Academic Affairs Officer. Changing the assigned user does not delete historical cases or responses.</p></section>
 </div>;
}
