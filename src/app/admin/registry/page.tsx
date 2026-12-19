import Link from "next/link";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { importRegistryAction } from "@/actions/admin";
import { ClearRegistryButton } from "@/components/admin/clear-registry-button";
import { Flash, TextArea, Field } from "@/components/ui";

export default async function Registry({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const q = await searchParams;
  await requirePermission("registry.manage");
  const [activeCount, totalCount, semesters, current] = await Promise.all([
    db.studentRegistry.count({ where: { active: true } }),
    db.studentRegistry.count(),
    db.studentSemester.findMany({ orderBy: { startedAt: "desc" }, include: { _count: { select: { students: true } } } }),
    db.studentSemester.findFirst({ where: { isCurrent: true }, include: { _count: { select: { students: true } } } }),
  ]);
  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><h1 className="text-2xl font-bold">Semester-based Student Registry</h1>
          <p className="mt-2 max-w-3xl text-sm text-slate-600">Only students on the active semester roster can qualify for elections. Each upload is saved as a permanent semester snapshot; previous rosters are retained for audit and past-election records.</p>
        </div>
        <Link href="/admin/registry/email-verification" className="btn btn-ghost inline-flex">Email verification centre →</Link>
      </div>
      <Flash {...q} />
      <div className="my-4 grid gap-3 sm:grid-cols-3">
        <div className="card"><p className="text-sm text-slate-500">Active semester</p><p className="text-lg font-bold">{current?.label ?? "None"}</p></div>
        <div className="card"><p className="text-sm text-slate-500">Eligible roster students</p><p className="text-2xl font-bold">{activeCount}</p></div>
        <div className="card"><p className="text-sm text-slate-500">All registry identities retained</p><p className="text-2xl font-bold">{totalCount}</p></div>
      </div>
      {current && <div className="card mb-4 flex flex-wrap items-center justify-between gap-3">
        <div><b>Current semester: {current.label}</b><p className="text-sm text-slate-500">{current._count.students} students currently eligible, subject to account verification.</p></div>
        <ClearRegistryButton />
      </div>}
      <form action={importRegistryAction} className="card space-y-3">
        <h2 className="text-lg font-semibold">Upload a new semester roster</h2>
        <p className="text-sm text-slate-600">Upload the official Registrar list. CSV and tab-separated rows are accepted. Required columns: registration number, full name, faculty/school, programme. A header row is optional.</p>
        <Field label="Semester name" name="semesterName" placeholder="2026-2027 D Semester 1" required />
        <div><label htmlFor="registryFile" className="mb-1 block text-sm font-medium">Choose official CSV file</label><input id="registryFile" name="registryFile" type="file" accept=".csv,text/csv,.tsv,text/tab-separated-values" className="block w-full rounded-lg border border-slate-300 p-2 text-sm" /><p className="mt-1 text-xs text-slate-500">Or paste the CSV/tab-separated contents below.</p></div>
        <TextArea label="Paste CSV or tab-separated rows (optional if a file is selected)" name="csv" rows={8} />
        <p className="text-xs text-amber-700">Activating this roster automatically archives the previous semester and updates voting eligibility. Historical semester snapshots are retained and are not deleted.</p>
        <button className="btn">Validate and activate semester roster</button>
      </form>
      <section className="mt-6">
        <h2 className="mb-3 text-lg font-semibold">Semester history</h2>
        <div className="space-y-2">
          {semesters.map((semester) => <div key={semester.id} className="card flex flex-wrap items-center justify-between gap-2">
            <div><b>{semester.label}</b><p className="text-xs text-slate-500">Started {semester.startedAt.toLocaleDateString()} · {semester._count.students} roster records{semester.closedAt ? ` · Cleared/closed ${semester.closedAt.toLocaleDateString()}` : ""}</p></div>
            <span className={semester.isCurrent ? "badge bg-green-100 text-green-800" : "badge"}>{semester.isCurrent ? "Current" : "Archived"}</span>
          </div>)}
          {!semesters.length && <p className="text-sm text-slate-500">No semester rosters have been uploaded yet.</p>}
        </div>
      </section>
    </>
  );
}
