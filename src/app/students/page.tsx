import Link from "next/link";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { Container, Empty, Flash } from "@/components/ui";
import { sendMessageRequestAction, saveStudentNicknameAction } from "@/actions/messaging";

export const metadata = { title: "Student Directory" };

export default async function StudentsPage({ searchParams }: { searchParams: Promise<{ q?: string; ok?: string; error?: string }> }) {
  const params = await searchParams;
  const user = await requireUser();
  const query = (params.q ?? "").trim().slice(0, 80);
  const users = await db.user.findMany({
    where: {
      role: "STUDENT", isActive: true, id: { not: user.id },
      ...(query ? { OR: [{ name: { contains: query, mode: "insensitive" as const } }, { programme: { contains: query, mode: "insensitive" as const } }] } : {}),
    },
    select: { id: true, name: true, avatarUrl: true, programme: true, yearOfStudy: true },
    orderBy: { name: "asc" },
    take: 100,
  });
  const preferences = await db.studentMessagingPreference.findMany({ where: { userId: { in: users.map((u) => u.id) }, discoverable: false }, select: { userId: true } });
  const hidden = new Set(preferences.map((p) => p.userId));
  const students = users.filter((u) => !hidden.has(u.id));
  const requests = await db.messageRequest.findMany({ where: { senderId: user.id, status: "PENDING" }, select: { recipientId: true } });
  const pending = new Set(requests.map((r) => r.recipientId));
  const savedRows = await db.savedStudent.findMany({ where: { ownerId: user.id }, select: { studentId: true, nickname: true } });
  const saved = new Map(savedRows.map((row) => [row.studentId, row.nickname]));

  return <Container>
    <Flash {...params} />
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div><p className="text-sm font-semibold uppercase tracking-wide text-must-600">MUST community</p><h1 className="mt-1 text-3xl font-bold">Student Directory</h1><p className="mt-2 text-sm text-slate-600">Find other students and send a private message request.</p></div>
      <div className="flex flex-wrap gap-2"><Link className="btn btn-ghost" href="/messages">My messages</Link><Link className="btn btn-ghost" href="/students/saved">My saved students</Link><Link className="btn btn-ghost" href="/messages/requests">Message requests</Link><Link className="btn btn-ghost" href="/messages/settings">Privacy settings</Link></div>
    </div>
    <form className="mt-6 flex gap-2" method="get">
      <input className="input min-w-0 flex-1" type="search" name="q" defaultValue={query} placeholder="Search by student name or programme" aria-label="Search students" />
      <button className="btn" type="submit">Search</button>
    </form>
    <p className="mt-3 text-xs text-slate-500">Only students who choose to be discoverable appear here. Contact details and registration numbers are never displayed.</p>
    <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {students.map((student) => <article key={student.id} className="card flex flex-col gap-3">
        <Link href={"/students/" + student.id} className="flex items-center gap-3 rounded-xl hover:opacity-80 focus-visible:outline focus-visible:outline-2 focus-visible:outline-must-600">
          <div className="h-12 w-12 shrink-0 overflow-hidden rounded-full bg-slate-100">{student.avatarUrl ? <img src={student.avatarUrl} alt="" className="h-full w-full object-cover" /> : <span className="grid h-full w-full place-items-center font-semibold text-slate-500">{student.name.split(/\s+/).slice(0,2).map(x=>x[0]).join("").toUpperCase()}</span>}</div>
          <div className="min-w-0 flex-1"><h2 className="truncate font-semibold">{student.name}</h2><p className="text-xs text-slate-500">{student.programme || "Programme not provided"}{student.yearOfStudy ? " · Year " + student.yearOfStudy : ""}</p></div>
          <span className="text-xs font-semibold text-must-700">View profile <i className="fa-solid fa-chevron-right ml-1"/></span>
        </Link>
        {saved.has(student.id) ? <div className="space-y-2"><p className="text-xs font-medium text-emerald-700">Saved privately as “{saved.get(student.id)}”</p><Link className="text-xs font-semibold text-must-700 hover:underline" href={"/students/" + student.id}>Edit saved name</Link></div> : <form action={saveStudentNicknameAction} className="space-y-2"><input type="hidden" name="studentId" value={student.id}/><input type="hidden" name="returnTo" value="/students"/><label className="block text-xs font-semibold text-slate-600">Save this student under your own name</label><div className="flex gap-2"><input className="input min-w-0 flex-1 text-sm" name="nickname" maxLength={60} required placeholder="Enter a name only you will see"/><button className="btn btn-sm" type="submit"><i className="fa-solid fa-bookmark mr-1"/>Save</button></div></form>}
        {pending.has(student.id) ? <span className="text-sm text-slate-500">Request pending</span> : <details className="mt-auto">
          <summary className="btn btn-sm inline-flex cursor-pointer list-none">Send message request</summary>
          <form action={sendMessageRequestAction} className="mt-3 space-y-2">
            <input type="hidden" name="recipientId" value={student.id} />
            <label className="block text-xs font-medium" htmlFor={"intro-"+student.id}>Introduce yourself</label>
            <textarea id={"intro-"+student.id} name="introduction" required minLength={5} maxLength={500} rows={3} className="input w-full" placeholder="Hi, I'd like to connect because..." />
            <button className="btn btn-sm" type="submit">Send request</button>
          </form>
        </details>}
      </article>)}
    </div>
    {students.length === 0 && <div className="mt-5"><Empty>No discoverable student accounts matched your search.</Empty></div>}
  </Container>;
}
