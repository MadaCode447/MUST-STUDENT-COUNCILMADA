import Link from "next/link";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { Container, Flash } from "@/components/ui";
import { saveMessagingPreferencesAction, unblockStudentAction } from "@/actions/messaging";

export const metadata = { title: "Messaging Privacy Settings" };

export default async function MessagingSettingsPage({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const params = await searchParams;
  const user = await requireUser();
  const [preference, blocks] = await Promise.all([
    db.studentMessagingPreference.findUnique({ where: { userId: user.id } }),
    db.userBlock.findMany({ where: { blockerId: user.id }, orderBy: { createdAt: "desc" }, select: { blockedId: true } }),
  ]);
  const blockedUsers = await db.user.findMany({
    where: { id: { in: blocks.map((block) => block.blockedId) } },
    select: { id: true, name: true, programme: true },
  });
  const blockedById = new Map(blockedUsers.map((blocked) => [blocked.id, blocked]));
  const blocked = blocks.map((item) => blockedById.get(item.blockedId)).filter((item): item is NonNullable<typeof item> => Boolean(item));
  return <Container>
    <Flash {...params}/>
    <div className="flex items-center justify-between gap-3"><div><h1 className="text-3xl font-bold">Messaging Privacy</h1><p className="mt-1 text-sm text-slate-600">Choose how other students can find and contact you.</p></div><Link href="/students" className="btn btn-ghost">Directory</Link></div>
    <form action={saveMessagingPreferencesAction} className="card mt-6 max-w-2xl space-y-5">
      <label className="flex items-start gap-3"><input type="checkbox" name="discoverable" defaultChecked={preference?.discoverable ?? true} className="mt-1"/><span><b>Show my profile in the Student Directory</b><span className="mt-1 block text-sm text-slate-600">When turned off, your profile will not appear in directory searches.</span></span></label>
      <div className="border-t pt-5"><label className="flex items-start gap-3"><input type="checkbox" name="allowMessagesFromEveryone" defaultChecked={preference?.allowMessagesFromEveryone ?? false} className="mt-1"/><span><b>Allow messages from everyone</b><span className="mt-1 block text-sm text-slate-600">When off, students must send a message request and you must accept it before a conversation begins. This is the default setting.</span></span></label></div>
      <button className="btn" type="submit">Save privacy settings</button>
    </form>
    <section className="card mt-6 max-w-2xl">
      <h2 className="text-lg font-semibold">Blocked students</h2>
      <p className="mt-1 text-sm text-slate-600">Students you block cannot send you messages or message requests. You can unblock them at any time.</p>
      {blocked.length === 0
        ? <p className="mt-4 rounded-lg bg-slate-50 p-4 text-sm text-slate-500">You have not blocked anyone.</p>
        : <ul className="mt-4 divide-y divide-slate-100">
          {blocked.map((student) => <li key={student.id} className="flex items-center justify-between gap-3 py-3">
            <div className="min-w-0"><p className="truncate font-medium">{student.name}</p><p className="truncate text-xs text-slate-500">{student.programme ?? "MUST student"}</p></div>
            <form action={unblockStudentAction}><input type="hidden" name="blockedId" value={student.id}/><input type="hidden" name="returnTo" value="/messages/settings"/><button className="btn btn-ghost btn-sm" type="submit"><i className="fa-solid fa-unlock mr-1" aria-hidden="true"/>Unblock</button></form>
          </li>)}
        </ul>}
    </section>
  </Container>;
}
