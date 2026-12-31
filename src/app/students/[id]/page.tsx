import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { Container, Flash } from "@/components/ui";
import { saveStudentNicknameAction, removeSavedStudentNicknameAction, sendMessageRequestAction } from "@/actions/messaging";

export const metadata = { title: "Student Profile" };

export default async function StudentProfilePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; error?: string }> }) {
  const [{ id }, query, viewer] = await Promise.all([params, searchParams, requireUser()]);
  if (id === viewer.id) notFound();
  const student = await db.user.findFirst({ where: { id, role: "STUDENT", isActive: true }, select: { id: true, name: true, avatarUrl: true, programme: true, yearOfStudy: true } });
  if (!student) notFound();
  const preference = await db.studentMessagingPreference.findUnique({ where: { userId: student.id }, select: { discoverable: true } });
  const [saved, pending, conversation, blocked] = await Promise.all([
    db.savedStudent.findUnique({ where: { ownerId_studentId: { ownerId: viewer.id, studentId: student.id } } }),
    db.messageRequest.findFirst({ where: { senderId: viewer.id, recipientId: student.id, status: "PENDING" } }),
    db.conversation.findFirst({ where: { members: { some: { userId: viewer.id } }, AND: { members: { some: { userId: student.id } } } }, select: { id: true } }),
    db.userBlock.findFirst({ where: { OR: [{ blockerId: viewer.id, blockedId: student.id }, { blockerId: student.id, blockedId: viewer.id }] } }),
  ]);
  // Private profiles remain hidden from directory visitors, but an existing chat participant
  // can still open the profile from the conversation avatar.
  if (preference?.discoverable === false && !conversation) notFound();
  const initials = student.name.split(/\\s+/).slice(0,2).map((part) => part[0] ?? "").join("").toUpperCase();
  return <Container><Flash {...query}/><Link href="/students" className="text-sm font-medium text-must-700 hover:underline">← Back to Student Directory</Link>
    <section className="card mx-auto mt-4 max-w-xl space-y-5"><div className="flex flex-col items-center text-center"><div className="h-28 w-28 overflow-hidden rounded-full bg-slate-100">{student.avatarUrl ? <img src={student.avatarUrl} alt={student.name} className="h-full w-full object-cover"/> : <span className="grid h-full w-full place-items-center text-2xl font-bold text-slate-500">{initials}</span>}</div><h1 className="mt-3 text-2xl font-bold">{student.name}</h1><p className="text-sm text-slate-500">{student.programme || "Programme not provided"}{student.yearOfStudy ? " · Year " + student.yearOfStudy : ""}</p></div>
      <div className="border-t border-slate-100 pt-4"><p className="mb-2 text-sm font-semibold">Save this student under a name only you can see</p>{saved ? <><p className="mb-2 text-sm text-emerald-700">Saved privately as “{saved.nickname}”</p><form action={saveStudentNicknameAction} className="flex gap-2"><input type="hidden" name="studentId" value={student.id}/><input type="hidden" name="returnTo" value={"/students/" + student.id}/><input className="input min-w-0 flex-1" name="nickname" maxLength={60} required defaultValue={saved.nickname}/><button className="btn btn-sm" type="submit">Update nickname</button></form><form action={removeSavedStudentNicknameAction} className="mt-2"><input type="hidden" name="studentId" value={student.id}/><button className="btn btn-ghost btn-sm w-full" type="submit">Remove from saved</button></form></> : <form action={saveStudentNicknameAction} className="flex gap-2"><input type="hidden" name="studentId" value={student.id}/><input type="hidden" name="returnTo" value={"/students/" + student.id}/><input className="input min-w-0 flex-1" name="nickname" maxLength={60} required placeholder="Your nickname (e.g. My Babe ❤️)"/><button className="btn btn-sm" type="submit"><i className="fa-solid fa-bookmark mr-1"/>Save</button></form>}</div>
      <div className="border-t border-slate-100 pt-4">{conversation ? <Link href={"/messages/" + conversation.id} className="btn w-full">Open conversation</Link> : blocked ? <p className="text-center text-sm text-slate-500">Messaging is unavailable.</p> : pending ? <p className="text-center text-sm text-slate-500">Message request pending</p> : <details><summary className="btn w-full cursor-pointer list-none">Send message request</summary><form action={sendMessageRequestAction} className="mt-3 space-y-2"><input type="hidden" name="recipientId" value={student.id}/><textarea className="input w-full" name="introduction" required minLength={5} maxLength={500} rows={3} placeholder="Introduce yourself..."/><button className="btn w-full" type="submit">Send request</button></form></details>}</div>
    </section></Container>;
}