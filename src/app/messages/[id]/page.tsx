import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { Container, Flash } from "@/components/ui";
import { blockStudentAction, reportStudentAction, unblockStudentAction } from "@/actions/messaging";
import { ChatExperience } from "@/components/ChatExperience";
import { MessageBody, MessageControls } from "@/components/MessageInteractions";

export const metadata = { title: "Private Conversation" };

export default async function ConversationPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; error?: string }> }) {
  const { id } = await params;
  const q = await searchParams;
  const user = await requireUser();
  const membership = await db.conversationMember.findFirst({ where: { conversationId: id, userId: user.id } });
  if (!membership) notFound();
  const [members, messages] = await Promise.all([
    db.conversationMember.findMany({ where: { conversationId: id }, select: { userId: true, lastReadAt: true } }),
    db.directMessage.findMany({ where: { conversationId: id }, orderBy: { createdAt: "desc" }, take: 200, include: { replyTo: { select: { id: true, body: true, senderId: true } }, reactions: { select: { emoji: true, userId: true } } } }),
  ]);
  messages.reverse();
  const senders = await db.user.findMany({ where: { id: { in: [...new Set(messages.map((message) => message.senderId))] } }, select: { id: true, name: true, avatarUrl: true } });
  const senderById = new Map(senders.map((sender) => [sender.id, sender]));
  const otherMember = members.find((m) => m.userId !== user.id);
  const otherId = otherMember?.userId;
  if (!otherId) notFound();
  const other = await db.user.findUnique({ where: { id: otherId }, select: { name: true, avatarUrl: true, programme: true } });
  if (!other) notFound();
  const [savedNickname, blockedByMe, blockedMe] = await Promise.all([
    db.savedStudent.findUnique({ where: { ownerId_studentId: { ownerId: user.id, studentId: otherId } }, select: { nickname: true } }),
    db.userBlock.findUnique({ where: { blockerId_blockedId: { blockerId: user.id, blockedId: otherId } } }),
    db.userBlock.findUnique({ where: { blockerId_blockedId: { blockerId: otherId, blockedId: user.id } } }),
  ]);
  if (!blockedByMe && !blockedMe) await db.conversationMember.updateMany({ where: { conversationId: id, userId: user.id }, data: { lastReadAt: new Date() } });
  const peerLastReadAt = otherMember?.lastReadAt;
  const initials = other.name.trim().split(/\s+/).slice(0, 2).map((part) => part[0] ?? "").join("").toUpperCase();

  return <Container>
    <Flash {...q} />
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <header className="flex items-center gap-3 border-b border-slate-200 bg-white px-4 py-3 sm:px-5">
        <Link href="/messages" aria-label="Back to messages" className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-slate-500 hover:bg-slate-100"><i className="fa-solid fa-arrow-left" aria-hidden="true" /></Link>
        <Link href={"/students/" + otherId} aria-label={"View " + other.name + " profile"} title="View profile" className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-full bg-gradient-to-tr from-fuchsia-100 to-amber-100 text-sm font-bold text-fuchsia-800 ring-offset-2 transition hover:ring-2 hover:ring-fuchsia-300">{other.avatarUrl ? <img src={other.avatarUrl} alt={other.name} className="h-full w-full object-cover" /> : initials}</Link>
        <span className="min-w-0 flex-1"><span className="block truncate font-semibold text-slate-900">{savedNickname?.nickname ?? other.name}</span><span className="block truncate text-xs text-slate-500">{savedNickname ? other.name + " · " : ""}{other.programme ?? "MUST student"}</span></span>
        {blockedByMe ? <form action={unblockStudentAction}><input type="hidden" name="blockedId" value={otherId}/><input type="hidden" name="returnTo" value={"/messages/" + id}/><button className="rounded-full border border-emerald-200 px-3 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-50" type="submit"><i className="fa-solid fa-unlock mr-1" aria-hidden="true"/>Unblock</button></form> : !blockedMe && <form action={blockStudentAction}><input type="hidden" name="blockedId" value={otherId} /><button className="grid h-9 w-9 place-items-center rounded-full text-slate-500 hover:bg-slate-100 hover:text-red-600" type="submit" aria-label="Block student" title="Block student"><i className="fa-solid fa-ban" aria-hidden="true" /></button></form>}
      </header>

      {!blockedByMe && !blockedMe && <ChatExperience conversationId={id} mentionableUsers={[{ id: otherId, name: other.name }]}>
        <div className="mx-auto mb-5 w-fit rounded-full bg-white/80 px-3 py-1 text-[11px] font-medium text-slate-500 shadow-sm">Your private conversation</div>
        {messages.map((message) => {
          const mine = message.senderId === user.id;
          const sender = senderById.get(message.senderId);
          const senderName = sender?.name ?? (mine ? user.name : other.name);
          const senderAvatar = sender?.avatarUrl;
          const senderInitials = senderName.trim().split(/\s+/).slice(0, 2).map((part) => part[0] ?? "").join("").toUpperCase();
          const seen = !!(mine && peerLastReadAt && peerLastReadAt >= message.createdAt);
          const replySender = message.replyTo ? senderById.get(message.replyTo.senderId)?.name ?? "Student" : "";
          return <div id={"message-" + message.id} key={message.id} className={mine ? "flex items-end justify-end gap-2" : "flex items-end justify-start gap-2"}>
            <Link href={mine ? "/dashboard/profile" : "/students/" + message.senderId} aria-label={"View " + senderName + " profile"} title="View profile" className={"grid h-8 w-8 shrink-0 place-items-center overflow-hidden rounded-full bg-gradient-to-tr from-fuchsia-100 to-amber-100 text-[10px] font-bold text-fuchsia-800 ring-offset-2 transition hover:ring-2 hover:ring-fuchsia-300 " + (mine ? "order-2" : "")}>
              {senderAvatar ? <img src={senderAvatar} alt={senderName} className="h-full w-full object-cover"/> : senderInitials}
            </Link>
            <MessageControls messageId={message.id} body={message.body} senderName={senderName} reactions={message.reactions} currentUserId={user.id} className={mine ? "order-1 w-fit max-w-[82%] sm:max-w-[72%]" : "w-fit max-w-[82%] sm:max-w-[72%]"} bubbleClassName={mine ? "w-fit max-w-full rounded-2xl rounded-br-md bg-[var(--chat-outgoing)] px-3 py-2 shadow-sm" : "w-fit max-w-full rounded-2xl rounded-bl-md bg-white px-3 py-2 shadow-sm"}>
              {message.replyTo && <a href={"#message-" + message.replyTo.id} className="mb-2 block rounded-lg border-l-4 border-fuchsia-500 bg-fuchsia-50 px-2.5 py-1.5 hover:bg-fuchsia-100">
                <span className="block text-[10px] font-bold text-fuchsia-700">Reply to {replySender}</span>
                <span className="block truncate text-xs text-slate-600">{message.replyTo.body || "Attachment"}</span>
              </a>}
              {message.mediaUrl && message.mediaType === "image" && <a href={message.mediaUrl} target="_blank" rel="noreferrer"><img src={message.mediaUrl} alt={message.mediaName ?? "Shared image"} className="mb-2 max-h-80 max-w-full rounded-xl object-contain"/></a>}
              {message.mediaUrl && message.mediaType === "video" && <video controls preload="metadata" src={message.mediaUrl} className="mb-2 max-h-80 max-w-full rounded-xl"/>}
              {message.mediaUrl && message.mediaType === "audio" && <div className="mb-2 min-w-56"><audio controls preload="metadata" src={message.mediaUrl} className="w-full"/><p className="mt-1 text-xs text-slate-500">Voice note</p></div>}
              {message.mediaUrl && message.mediaType === "file" && <a href={message.mediaUrl} target="_blank" rel="noreferrer" className="mb-2 flex items-center gap-2 rounded-xl border border-slate-200 bg-white/70 p-3 text-sm font-medium text-slate-700 hover:bg-white"><i className="fa-solid fa-file-arrow-down text-lg" aria-hidden="true"/><span className="min-w-0 break-all">{message.mediaName ?? "Download attachment"}</span></a>}
              {message.body && <MessageBody body={message.body}/>}
              <span className="ml-2 inline-flex items-center gap-1 whitespace-nowrap align-baseline text-[10px] leading-none text-slate-500"><span>{new Date(message.createdAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}</span>{mine && <i className={"fa-solid fa-check-double " + (seen ? "text-blue-500" : "text-slate-400")} aria-label={seen ? "Seen" : "Sent"}/>}</span>
            </MessageControls>
          </div>;
        })}
        {messages.length === 0 && <p className="mx-auto w-fit rounded-full bg-white/80 px-4 py-2 text-xs text-slate-500">Say hello to start chatting.</p>}
      </ChatExperience>}
      {(blockedByMe || blockedMe) && <div className="min-h-[48vh] bg-[#eaf2e9] px-3 py-5 sm:min-h-[58vh] sm:px-6"><p className="mx-auto max-w-md rounded-xl bg-amber-100 p-3 text-center text-sm text-amber-900">{blockedByMe ? "You blocked this student." : "This student has blocked you."} Messaging is disabled.</p></div>}
    </section>

    <details className="mt-4 text-sm"><summary className="cursor-pointer text-slate-600">Report this student</summary><form action={reportStudentAction} className="card mt-2 space-y-2"><input type="hidden" name="reportedUserId" value={otherId}/><input type="hidden" name="conversationId" value={id}/><label className="block text-sm font-medium" htmlFor="report-reason">Reason</label><select id="report-reason" name="reason" className="input w-full" required><option value="">Choose a reason</option><option>Harassment or bullying</option><option>Threatening or abusive messages</option><option>Spam or scams</option><option>Inappropriate content</option><option>Other</option></select><textarea name="details" rows={3} maxLength={2000} className="input w-full" placeholder="Add details (optional)"/><button className="btn btn-sm" type="submit">Submit report</button></form></details>
  </Container>;
}
