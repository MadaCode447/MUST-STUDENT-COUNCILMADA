import Link from "next/link";
import { redirect } from "next/navigation";
import { requirePermission } from "@/lib/auth";
import { db } from "@/lib/db";
import { Flash, Empty } from "@/components/ui";
import { saveHostelDirectorateAction } from "@/actions/hostels";

export const metadata = { title: "Hostel Assessment Directorate | Admin" };

export default async function HostelDirectoratePage({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const actor = await requirePermission("users.manage");
  if (actor.role !== "SUPER_ADMIN") redirect("/admin/hostels");
  const sp = await searchParams;
  const staff = await db.user.findMany({
    where: { isActive: true, role: { not: "STUDENT" } },
    orderBy: [{ role: "asc" }, { name: "asc" }],
    select: { id: true, name: true, email: true, role: true, permissions: true },
  });
  const appointed = staff.filter(person => person.permissions.includes("hostel.directorate"));
  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <Link href="/admin/hostels" className="text-sm font-medium text-must-700 hover:underline">← Back to Hostel Assessment</Link>
      <h1 className="mt-3 text-2xl font-bold">Hostel Assessment Directorate</h1>
      <p className="mt-1 text-sm text-slate-600">
        Appoint the staff responsible for the MUST SRC hostel assessment programme. Selected members receive access to the hostel assessment dashboard, inspections, reviews, publishing, surveys and recommendations.
      </p>
      <div className="mt-4"><Flash ok={sp.ok} error={sp.error} /></div>
      <div className="mt-5 rounded-xl border border-slate-200 p-4">
        <p className="text-sm font-semibold">Current directorate: {appointed.length} member{appointed.length === 1 ? "" : "s"}</p>
        <p className="mt-1 text-xs text-slate-500">Only active staff accounts are listed. The Super Administrator is included and can be appointed like any other member. The Super Administrator retains system-wide access even when not appointed to this directorate.</p>
      </div>
      {staff.length === 0 ? <div className="mt-5"><Empty>No active staff accounts are available.</Empty></div> : (
        <form action={saveHostelDirectorateAction} className="mt-5 card p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-semibold">Choose responsible officers</h2>
            <span className="text-xs text-slate-500">Select one or more staff members</span>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {staff.map(person => (
              <label key={person.id} className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 p-3">
                <input type="checkbox" name="memberIds" value={person.id} defaultChecked={person.permissions.includes("hostel.directorate")} className="mt-1 h-4 w-4" />
                <span className="min-w-0">
                  <span className="block font-semibold">{person.name}</span>
                  <span className="block break-all text-xs text-slate-500">{person.email}</span>
                  <span className="mt-1 block text-xs text-slate-500">{person.role.replaceAll("_", " ")}</span>
                </span>
              </label>
            ))}
          </div>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button className="rounded-lg bg-must-600 px-5 py-2.5 text-sm font-semibold text-white">Save Directorate</button>
            <Link href="/admin/hostels" className="text-sm font-medium text-slate-600 hover:underline">Cancel</Link>
          </div>
          <p className="mt-3 text-xs text-slate-500">Saving replaces the current directorate membership. Members removed here lose their individual hostel-specific grants; their other permissions are preserved.</p>
        </form>
      )}
    </div>
  );
}
