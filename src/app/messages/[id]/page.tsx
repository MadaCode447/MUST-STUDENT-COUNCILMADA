import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { Container, Flash } from "@/components/ui";
import { fmtDateTime } from "@/lib/utils";
import { blockStudentAction, reportStudentAction, sendDirectMessageAction } from "@/actions/messaging";

export const metadata = { title: "Private Conversation" };

export default async function ConversationPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; error?: string }> }) {
  const { id } = await params;
  const q = await searchParams;
  const user = await requireUser();
  const membership = await db.conversationMember.findFirst({ where: { conversationId: id, userId: user.id } });
  if (!membership) notFound();
  const [members, messages] = await Promise.all([
    db.conversationMember.findMany({ where: { conversationId: id }, select: { userId: true } }),
    db.directMessage.findMany({ where: { conversationId: id }, orderBy: { createdAt: "asc" }, take: 200 }),
  ]);
  const otherId = members.find(m=>m.userId!==user.id)?.userId;
  if (!otherId) notFound();
  const other = await db.user.findUnique({ where: { id: otherId }, select: { name: true, avatarUrl: true, programme: true } });
  if (!other) notFound();
  const [blockedByMe, blockedMe] = await Promise.all([
    db.userBlock.findUnique({ where: { blockerId_blockedId: { blockerId: user.id, blockedId: otherId } } }),
    db.userBlock.findUnique({ where: { blockerId_blockedId: { blockerId: otherId, blockedId: user.id } } }),
  ]);
  if (!blockedByMe && !blockedMe) await db.conversationMember.updateMany({ where: { conversationId: id, userId: user.id }, data: { lastReadAt: new Date() } });
  return <Container>
    <Flash {...q}/>
    <div className="flex flex-wrap items-center justify-between gap-3"><div><Link href="/messages" className="text-sm text-must-600 underline">← All messages</Link><h1 className="mt-2 text-2xl font-bold">{other.name}</h1><p className="text-sm text-slate-500">{other.programme ?? "MUST student"}</p></div>
      <div className="flex flex-wrap gap-2"><form action={blockStudentAction}><input type="hidden" name="blockedId" value={otherId}/><button className="btn btn-sm btn-ghost" type="submit">Block</button></form></div>
    </div>
    <section className="card mt-5 space-y-3">
      {messages.map(m=><div key={m.id} className={m.senderId===user.id?"ml-8 rounded-xl bg-must-50 p-3":"mr-8 rounded-xl bg-slate-100 p-3"}><p className="whitespace-pre-wrap break-words text-sm">{m.body}</p><p className="mt-1 text-right text-xs text-slate-500">{m.senderId===user.id?"You · ":""}{fmtDateTime(m.createdAt)}</p></div>)}
      {messages.length===0 && <p className="text-sm text-slate-500">No messages yet.</p>}
      {(blockedByMe || blockedMe) && <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{blockedByMe?"You blocked this student.":"This student has blocked you."} Messaging is disabled.</p>}
      {!blockedByMe && !blockedMe && <form action={sendDirectMessageAction} className="border-t pt-4"><input type="hidden" name="conversationId" value={id}/><label htmlFor="message-body" className="sr-only">Your message</label><textarea id="message-body" name="body" required maxLength={4000} rows={3} className="input w-full" placeholder="Write a message..."/><div className="mt-2 flex justify-end"><button className="btn" type="submit">Send message</button></div></form>}
    </section>
    <details className="mt-4 text-sm"><summary className="cursor-pointer text-slate-600">Report this student</summary><form action={reportStudentAction} className="card mt-2 space-y-2"><input type="hidden" name="reportedUserId" value={otherId}/><input type="hidden" name="conversationId" value={id}/><label className="block text-sm font-medium" htmlFor="report-reason">Reason</label><select id="report-reason" name="reason" className="input w-full" required><option value="">Choose a reason</option><option>Harassment or bullying</option><option>Threatening or abusive messages</option><option>Spam or scams</option><option>Inappropriate content</option><option>Other</option></select><textarea name="details" rows={3} maxLength={2000} className="input w-full" placeholder="Add details (optional)"/><button className="btn btn-sm" type="submit">Submit report</button></form></details>
  </Container>;
}
