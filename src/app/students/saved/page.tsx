import Link from "next/link";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { Container, Empty, Flash } from "@/components/ui";
import { saveStudentNicknameAction, removeSavedStudentNicknameAction } from "@/actions/messaging";

export const metadata = { title: "My Saved Students" };

export default async function SavedStudentsPage({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const params = await searchParams;
  const user = await requireUser();
  const saved = await db.savedStudent.findMany({ where: { ownerId: user.id }, orderBy: { createdAt: "desc" } });
  const people = await db.user.findMany({ where: { id: { in: saved.map((entry) => entry.studentId) }, role: "STUDENT", isActive: true }, select: { id: true, name: true, avatarUrl: true, programme: true, yearOfStudy: true } });
  const byId = new Map(people.map((person) => [person.id, person]));
  return <Container><Flash {...params}/><div className="mb-5 flex items-center justify-between gap-3"><div><h1 className="text-3xl font-bold">My Saved Students</h1><p className="mt-1 text-sm text-slate-500">Your nicknames are private and only visible to you.</p></div><Link href="/students" className="btn">Find students</Link></div>
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{saved.map((entry) => { const person = byId.get(entry.studentId); if (!person) return null; return <article key={entry.id} className="card space-y-3">
      <Link href={"/students/" + person.id} className="flex items-center gap-3"><span className="grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-full bg-slate-100">{person.avatarUrl ? <img src={person.avatarUrl} alt="" className="h-full w-full object-cover"/> : person.name.split(/\s+/).slice(0,2).map((x) => x[0]).join("").toUpperCase()}</span><span className="min-w-0"><span className="block truncate font-semibold">{entry.nickname}</span><span className="block truncate text-xs text-slate-500">Official name: {person.name}</span></span></Link>
      <p className="text-xs text-slate-500">{person.programme || "Programme not provided"}{person.yearOfStudy ? " · Year " + person.yearOfStudy : ""}</p>
      <form action={saveStudentNicknameAction} className="flex gap-2"><input type="hidden" name="studentId" value={person.id}/><input type="hidden" name="returnTo" value="/students/saved"/><input className="input min-w-0 flex-1" name="nickname" maxLength={60} required defaultValue={entry.nickname}/><button className="btn btn-sm" type="submit">Update</button></form>
      <form action={removeSavedStudentNicknameAction}><input type="hidden" name="studentId" value={person.id}/><button className="btn btn-ghost btn-sm w-full" type="submit">Remove from saved</button></form>
    </article>; })}</div>{saved.length === 0 && <Empty>You have not saved anyone yet. Find a student and give them a nickname.</Empty>}</Container>;
}