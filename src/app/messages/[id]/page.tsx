import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { Container, Flash } from "@/components/ui";
import { fmtDateTime } from "@/lib/utils";
import { blockStudentAction, reportStudentAction, sendDirectMessageAction, unblockStudentAction } from "@/actions/messaging";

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
  const otherId = members.find((m) => m.userId !== user.id)?.userId;
  if (!otherId) notFound();
  const other = await db.user.findUnique({ where: { id: otherId }, select: { name: true, avatarUrl: true, programme: true } });
  if (!other) notFound();
  const [blockedByMe, blockedMe] = await Promise.all([
    db.userBlock.findUnique({ where: { blockerId_blockedId: { blockerId: user.id, blockedId: otherId } } }),
    db.userBlock.findUnique({ where: { blockerId_blockedId: { blockerId: otherId, blockedId: user.id } } }),
  ]);
  if (!blockedByMe && !blockedMe) await db.conversationMember.updateMany({ where: { conversationId: id, userId: user.id }, data: { lastReadAt: new Date() } });
  const initials = other.name.trim().split(/\s+/).slice(0, 2).map((part) => part[0] ?? "").join("").toUpperCase();

  return <Container>
    <Flash {...q} />
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <header className="flex items-center gap-3 border-b border-slate-200 bg-white px-4 py-3 sm:px-5">
        <Link href="/messages" aria-label="Back to messages" className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-slate-500 hover:bg-slate-100"><i className="fa-solid fa-arrow-left" aria-hidden="true" /></Link>
        <span className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-full bg-emerald-100 text-sm font-bold text-emerald-800">{other.avatarUrl ? <img src={other.avatarUrl} alt="" className="h-full w-full object-cover" /> : initials}</span>
        <span className="min-w-0 flex-1"><span className="block truncate font-semibold text-slate-900">{other.name}</span><span className="block truncate text-xs text-slate-500">{other.programme ?? "MUST student"}</span></span>
        {blockedByMe ? <form action={unblockStudentAction}><input type="hidden" name="blockedId" value={otherId}/><input type="hidden" name="returnTo" value={"/messages/" + id}/><button className="rounded-full border border-emerald-200 px-3 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-50" type="submit"><i className="fa-solid fa-unlock mr-1" aria-hidden="true"/>Unblock</button></form> : !blockedMe && <form action={blockStudentAction}><input type="hidden" name="blockedId" value={otherId} /><button className="grid h-9 w-9 place-items-center rounded-full text-slate-500 hover:bg-slate-100 hover:text-red-600" type="submit" aria-label="Block student" title="Block student"><i className="fa-solid fa-ban" aria-hidden="true" /></button></form>}
      </header>

      <div className="min-h-[48vh] space-y-3 bg-[#eaf2e9] px-3 py-5 sm:min-h-[58vh] sm:px-6">
        <div className="mx-auto mb-5 w-fit rounded-full bg-white/80 px-3 py-1 text-[11px] font-medium text-slate-500 shadow-sm">Your private conversation</div>
        {messages.map((message) => {
          const mine = message.senderId === user.id;
          return <div key={message.id} className={mine ? "flex justify-end" : "flex justify-start"}>
            <div className={mine ? "max-w-[88%] rounded-2xl rounded-br-md bg-[#d9fdd3] px-3.5 py-2.5 shadow-sm sm:max-w-[72%]" : "max-w-[88%] rounded-2xl rounded-bl-md bg-white px-3.5 py-2.5 shadow-sm sm:max-w-[72%]"}>
              <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-slate-800">{message.body}</p>
              <p className="mt-1 text-right text-[10px] text-slate-500">{fmtDateTime(message.createdAt)} {mine && <i className="fa-solid fa-check ml-1 text-emerald-700" aria-label="Sent" />}</p>
            </div>
          </div>;
        })}
        {messages.length === 0 && <p className="mx-auto w-fit rounded-full bg-white/80 px-4 py-2 text-xs text-slate-500">Say hello to start chatting.</p>}
        {(blockedByMe || blockedMe) && <p className="mx-auto max-w-md rounded-xl bg-amber-100 p-3 text-center text-sm text-amber-900">{blockedByMe ? "You blocked this student." : "This student has blocked you."} Messaging is disabled.</p>}
      </div>

      {!blockedByMe && !blockedMe && <form action={sendDirectMessageAction} className="flex items-end gap-2 border-t border-slate-200 bg-white p-3 sm:p-4">
        <input type="hidden" name="conversationId" value={id} />
        <label htmlFor="message-body" className="sr-only">Your message</label>
        <textarea id="message-body" name="body" required maxLength={4000} rows={1} className="max-h-32 min-h-12 flex-1 resize-y rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100" placeholder="Write a message..." />
        <button className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-emerald-600 text-white shadow-sm transition hover:bg-emerald-700" type="submit" aria-label="Send message" title="Send message"><i className="fa-solid fa-paper-plane" aria-hidden="true" /></button>
      </form>}
    </section>

    <details className="mt-4 text-sm"><summary className="cursor-pointer text-slate-600">Report this student</summary><form action={reportStudentAction} className="card mt-2 space-y-2"><input type="hidden" name="reportedUserId" value={otherId}/><input type="hidden" name="conversationId" value={id}/><label className="block text-sm font-medium" htmlFor="report-reason">Reason</label><select id="report-reason" name="reason" className="input w-full" required><option value="">Choose a reason</option><option>Harassment or bullying</option><option>Threatening or abusive messages</option><option>Spam or scams</option><option>Inappropriate content</option><option>Other</option></select><textarea name="details" rows={3} maxLength={2000} className="input w-full" placeholder="Add details (optional)"/><button className="btn btn-sm" type="submit">Submit report</button></form></details>
  </Container>;
}
