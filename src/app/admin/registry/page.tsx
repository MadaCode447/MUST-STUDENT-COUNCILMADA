import Link from "next/link";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { appendRegistryYearGroupAction, importRegistryAction } from "@/actions/admin";
import { ClearRegistryButton } from "@/components/admin/clear-registry-button";
import { Flash, TextArea, Field } from "@/components/ui";

export default async function Registry({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const q = await searchParams;
  await requirePermission("registry.manage");
  const [activeCount, totalCount, semesters, current, yearCounts] = await Promise.all([
    db.studentRegistry.count({ where: { active: true } }),
    db.studentRegistry.count(),
    db.studentSemester.findMany({ orderBy: { startedAt: "desc" }, include: { _count: { select: { students: true } } } }),
    db.studentSemester.findFirst({ where: { isCurrent: true }, include: { _count: { select: { students: true } } } }),
    db.studentSemesterStudent.groupBy({ by: ["yearOfStudy"], where: { semester: { isCurrent: true } }, _count: { _all: true }, orderBy: { yearOfStudy: "asc" } }),
  ]);
  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><h1 className="text-2xl font-bold">Semester-based Student Registry</h1>
          <p className="mt-2 max-w-3xl text-sm text-slate-600">New elections use the active semester roster. Each election keeps its assigned roster snapshot even after that semester is archived; previous rosters are retained for audit.</p>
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
      {current && <section className="card mb-4 space-y-3">
        <div><h2 className="text-lg font-semibold">Current semester year groups</h2><p className="text-sm text-slate-600">All uploads below are added to <b>{current.label}</b>. Existing students and other year groups are kept.</p></div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">{[1,2,3,4,5].map((year) => { const count = yearCounts.find((item) => item.yearOfStudy === year)?._count._all ?? 0; return <div key={year} className="rounded-lg border border-slate-200 p-3"><p className="text-xs text-slate-500">Year {year}</p><p className="text-xl font-bold">{count}</p><p className="text-xs text-slate-500">students</p></div>; })}</div>
        {(yearCounts.find((item) => item.yearOfStudy === null)?._count._all ?? 0) > 0 && <p className="text-xs text-amber-700">{yearCounts.find((item) => item.yearOfStudy === null)?._count._all} existing students still need a year assigned. Upload their list under the correct year to assign them without duplicating them.</p>}
        <form action={appendRegistryYearGroupAction} className="space-y-3 border-t border-slate-200 pt-3">
          <h3 className="font-semibold">Add students to this semester</h3>
          <div><label htmlFor="appendYear" className="mb-1 block text-sm font-medium">Year of study</label><select id="appendYear" name="yearOfStudy" required className="w-full rounded-lg border border-slate-300 p-2 text-sm"><option value="">Select year</option>{[1,2,3,4,5].map((year) => <option key={year} value={year}>Year {year}</option>)}</select></div>
          <div><label htmlFor="appendRegistryFile" className="mb-1 block text-sm font-medium">Choose CSV/TSV file</label><input id="appendRegistryFile" name="registryFile" type="file" accept=".csv,text/csv,.tsv,text/tab-separated-values" className="block w-full rounded-lg border border-slate-300 p-2 text-sm" /><p className="mt-1 text-xs text-slate-500">Accepts the standard four-column format or Engineering export: Programme, Registration Number, Last Name, First Name, Gender. Gender is ignored; the Engineering export is assigned to School of Engineering.</p></div>
          <TextArea label="Or paste CSV/tab-separated rows" name="csv" rows={6} />
          <button className="btn">Add students to current semester</button>
        </form>
      </section>}
      <form action={importRegistryAction} className="card space-y-3">
        <h2 className="text-lg font-semibold">Create a new semester roster</h2>
        <p className="text-sm text-slate-600">Use this only when starting a genuinely new semester. To add another year group to the current semester, use the section above. CSV and tab-separated rows are accepted. Supported formats: registration number, full name, faculty/school, programme; or Engineering export: Programme, Registration Number, Last Name, First Name, Gender. Gender is ignored, and the Engineering export is assigned to School of Engineering. A header row is required for the five-column format.</p>
        <Field label="Semester name" name="semesterName" placeholder="2026-2027 D Semester 1" required />
        <div><label htmlFor="registryFile" className="mb-1 block text-sm font-medium">Choose official CSV file</label><input id="registryFile" name="registryFile" type="file" accept=".csv,text/csv,.tsv,text/tab-separated-values" className="block w-full rounded-lg border border-slate-300 p-2 text-sm" /><p className="mt-1 text-xs text-slate-500">Or paste the CSV/tab-separated contents below.</p></div>
        <TextArea label="Paste CSV or tab-separated rows (optional if a file is selected)" name="csv" rows={8} />
        <p className="text-xs text-amber-700">Activating this roster archives the previous semester. New elections use the new roster; existing elections keep their original roster snapshots.</p>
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
