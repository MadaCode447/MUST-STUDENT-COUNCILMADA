import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { Container, Flash } from "@/components/ui";
import { blockStudentAction, reportStudentAction, unblockStudentAction } from "@/actions/messaging";
import { ChatExperience } from "@/components/ChatExperience";
import { ClearConversationButton, MessageBody, MessageControls } from "@/components/MessageInteractions";

export const metadata = { title: "Private Conversation" };

export default async function ConversationPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; error?: string }> }) {
  const { id } = await params;
  const q = await searchParams;
  const user = await requireUser();
  const membership = await db.conversationMember.findFirst({ where: { conversationId: id, userId: user.id } });
  if (!membership) notFound();
  const [members, messages] = await Promise.all([
    db.conversationMember.findMany({ where: { conversationId: id }, select: { userId: true, lastReadAt: true, typingUntil: true, recordingUntil: true } }),
    db.directMessage.findMany({ where: { conversationId: id, deletions: { none: { userId: user.id } } }, orderBy: { createdAt: "desc" }, take: 200, include: { replyTo: { select: { id: true, body: true, senderId: true } }, reactions: { select: { emoji: true, userId: true } } } }),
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
  const peerTyping = !!otherMember?.typingUntil && otherMember.typingUntil > new Date();
  const peerRecording = !!otherMember?.recordingUntil && otherMember.recordingUntil > new Date();
  const initials = other.name.trim().split(/\s+/).slice(0, 2).map((part) => part[0] ?? "").join("").toUpperCase();
  const inboxMemberships = await db.conversationMember.findMany({ where: { userId: user.id }, include: { conversation: { include: { messages: { where: { deletions: { none: { userId: user.id } } }, orderBy: { createdAt: "desc" }, take: 1 } } } }, orderBy: { joinedAt: "desc" } });
  const inboxPeerRows = await db.conversationMember.findMany({ where: { conversationId: { in: inboxMemberships.map((item) => item.conversationId) }, userId: { not: user.id } }, select: { conversationId: true, userId: true, typingUntil: true, recordingUntil: true } });
  const inboxPeerIds = [...new Set(inboxPeerRows.map((item) => item.userId))];
  const inboxPeople = await db.user.findMany({ where: { id: { in: inboxPeerIds } }, select: { id: true, name: true, avatarUrl: true } });
  const inboxPersonById = new Map(inboxPeople.map((person) => [person.id, person]));
  const inboxNicknames = await db.savedStudent.findMany({ where: { ownerId: user.id, studentId: { in: inboxPeerIds } }, select: { studentId: true, nickname: true } });
  const inboxNicknameById = new Map(inboxNicknames.map((item) => [item.studentId, item.nickname]));
  const inboxItems = inboxMemberships.map((item) => {
    const peerId = inboxPeerRows.find((peer) => peer.conversationId === item.conversationId)?.userId;
    const peer = peerId ? inboxPersonById.get(peerId) : null;
    const last = item.conversation.messages[0];
    const peerPresence = inboxPeerRows.find((entry) => entry.conversationId === item.conversationId);
    const activeNow = !!peerPresence && ((peerPresence.typingUntil && peerPresence.typingUntil > new Date()) || (peerPresence.recordingUntil && peerPresence.recordingUntil > new Date()));
    return { id: item.conversationId, peer, nickname: peerId ? inboxNicknameById.get(peerId) : undefined, last, unread: !!(last && last.senderId !== user.id && (!item.lastReadAt || last.createdAt > item.lastReadAt)), activeNow, typing: !!peerPresence?.typingUntil && peerPresence.typingUntil > new Date(), recording: !!peerPresence?.recordingUntil && peerPresence.recordingUntil > new Date() };
  }).sort((a, b) => (b.last?.createdAt.getTime() ?? 0) - (a.last?.createdAt.getTime() ?? 0));

  return <Container className="!max-w-none !px-0 !py-0">
    <div className="px-4 pt-3 sm:px-6"><Flash {...q} /></div>
    <section data-chat-viewport className="fixed inset-0 z-[70] grid h-[100dvh] min-h-0 grid-cols-1 overflow-hidden border-0 bg-white md:grid-cols-[300px_minmax(0,1fr)] lg:grid-cols-[340px_minmax(0,1fr)]">
      <aside className="hidden min-h-0 flex-col border-r border-fuchsia-100 bg-white md:flex">
        <div className="border-b border-fuchsia-100 p-4"><div className="flex items-center justify-between"><h2 className="text-2xl font-bold text-[#050505]">Chats</h2><Link href="/messages/requests" className="text-xs font-semibold text-fuchsia-600 hover:underline">Requests</Link></div><form action="/messages" method="get" className="mt-3"><input name="q" aria-label="Search conversations" placeholder="Search conversations" className="w-full rounded-full bg-[#fff7fb] px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-fuchsia-100"/></form></div>
        <nav aria-label="Your conversations" className="min-h-0 flex-1 overflow-y-auto p-2">{inboxItems.map((item) => { const peerName = item.peer?.name ?? "Student account"; const initials = peerName.trim().split(/\s+/).slice(0,2).map((part) => part[0] ?? "").join("").toUpperCase(); return <Link key={item.id} href={"/messages/" + item.id} aria-current={item.id === id ? "page" : undefined} className={"flex items-center gap-3 rounded-xl px-3 py-3 transition " + (item.id === id ? "bg-gradient-to-tr from-fuchsia-100 to-amber-100" : "hover:bg-fuchsia-50")}><span className="relative grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-full bg-gradient-to-tr from-fuchsia-100 to-amber-100 text-sm font-bold text-fuchsia-600">{item.peer?.avatarUrl ? <img src={item.peer.avatarUrl} alt="" className="h-full w-full object-cover"/> : initials}{item.unread && <i className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-white bg-gradient-to-r from-fuchsia-600 via-rose-500 to-amber-400"/>}</span><span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold text-[#050505]">{item.nickname ?? peerName}</span><span className="mt-1 block truncate text-xs text-[#65676b]">{item.recording ? "Recording audio…" : item.typing ? "Typing…" : item.last ? (item.last.senderId === user.id ? "You: " : "") + (item.last.body || item.last.mediaName || "Attachment") : "Start your conversation"}</span></span>{item.unread && <span className="h-2 w-2 shrink-0 rounded-full bg-gradient-to-r from-fuchsia-600 via-rose-500 to-amber-400"/>}{item.activeNow && <span className="h-2.5 w-2.5 shrink-0 rounded-full border-2 border-white bg-[#31a24c]" aria-label="Active"/>}</Link>; })}{inboxItems.length === 0 && <p className="p-4 text-sm text-[#65676b]">Your conversations will appear here.</p>}</nav>
        <div className="border-t border-fuchsia-100 p-3"><Link href="/messages" className="text-xs font-semibold text-fuchsia-600 hover:underline">Open full inbox</Link></div>
      </aside>
      <div className="flex h-full min-h-0 min-w-0 flex-col overflow-hidden">
      <header className="flex shrink-0 items-center gap-3 border-b border-fuchsia-100 bg-white px-4 py-3 pt-[max(.75rem,env(safe-area-inset-top))] sm:px-5">
        <Link href="/messages" aria-label="Back to messages" className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-slate-500 hover:bg-slate-100"><i className="fa-solid fa-arrow-left" aria-hidden="true" /></Link>
        <Link href={"/students/" + otherId} aria-label={"View " + other.name + " profile"} title="View profile" className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-full bg-gradient-to-tr from-fuchsia-100 to-amber-100 text-sm font-bold text-fuchsia-600 ring-offset-2 transition hover:ring-2 hover:ring-fuchsia-400">{other.avatarUrl ? <img src={other.avatarUrl} alt={other.name} className="h-full w-full object-cover" /> : initials}</Link>
        <span className="min-w-0 flex-1"><span className="block truncate font-semibold text-slate-900">{savedNickname?.nickname ?? other.name}</span><span className="block truncate text-xs text-slate-500">{peerRecording ? "Recording audio…" : peerTyping ? "Typing…" : (savedNickname ? other.name + " · " : "") + (other.programme ?? "MUST student")}</span></span>
        {!blockedByMe && !blockedMe && <ClearConversationButton conversationId={id} />}
        {blockedByMe ? <form action={unblockStudentAction}><input type="hidden" name="blockedId" value={otherId}/><input type="hidden" name="returnTo" value={"/messages/" + id}/><button className="rounded-full border border-emerald-200 px-3 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-50" type="submit"><i className="fa-solid fa-unlock mr-1" aria-hidden="true"/>Unblock</button></form> : !blockedMe && <form action={blockStudentAction}><input type="hidden" name="blockedId" value={otherId} /><button className="grid h-9 w-9 place-items-center rounded-full text-slate-500 hover:bg-slate-100 hover:text-red-600" type="submit" aria-label="Block student" title="Block student"><i className="fa-solid fa-ban" aria-hidden="true" /></button></form>}
      </header>

      {!blockedByMe && !blockedMe && <ChatExperience conversationId={id} mentionableUsers={[{ id: otherId, name: other.name }]} >
        <div className="mx-auto mb-5 w-fit rounded-full bg-white/90 px-3 py-1 text-[11px] font-medium text-slate-500 shadow-sm">Your private conversation</div>
        {messages.map((message) => {
          const mine = message.senderId === user.id;
          const sender = senderById.get(message.senderId);
          const senderName = sender?.name ?? (mine ? user.name : other.name);
          const senderAvatar = sender?.avatarUrl;
          const senderInitials = senderName.trim().split(/\s+/).slice(0, 2).map((part) => part[0] ?? "").join("").toUpperCase();
          const seen = !!(mine && peerLastReadAt && peerLastReadAt >= message.createdAt);
          const replySender = message.replyTo ? senderById.get(message.replyTo.senderId)?.name ?? "Student" : "";
          return <div id={"message-" + message.id} key={message.id} className={mine ? "flex items-end justify-end gap-2" : "flex items-end justify-start gap-2"}>
            <Link href={mine ? "/dashboard/profile" : "/students/" + message.senderId} aria-label={"View " + senderName + " profile"} title="View profile" className={"grid h-8 w-8 shrink-0 place-items-center overflow-hidden rounded-full bg-gradient-to-tr from-fuchsia-100 to-amber-100 text-[10px] font-bold text-fuchsia-600 ring-offset-2 transition hover:ring-2 hover:ring-fuchsia-300 " + (mine ? "order-2" : "")}>
              {senderAvatar ? <img src={senderAvatar} alt={senderName} className="h-full w-full object-cover"/> : senderInitials}
            </Link>
            <MessageControls isMine={mine} messageId={message.id} body={message.body} senderName={senderName} reactions={message.reactions} currentUserId={user.id} className={mine ? "order-1 w-fit max-w-[82%] sm:max-w-[72%]" : "w-fit max-w-[82%] sm:max-w-[72%]"} bubbleClassName={mine ? "w-fit max-w-full rounded-2xl rounded-br-md border border-blue-500/20 bg-gradient-to-br from-sky-500 via-blue-600 to-indigo-600 px-3 py-2 text-white shadow-md [&_a]:text-white [&_p]:text-white" : "w-fit max-w-full rounded-2xl rounded-bl-md border border-slate-200 bg-slate-100 px-3 py-2 text-slate-900 shadow-sm"}>
              {message.replyTo && <a href={"#message-" + message.replyTo.id} className="mb-2 block rounded-lg border-l-4 border-fuchsia-400 bg-fuchsia-50 px-2.5 py-1.5 hover:bg-rose-100">
                <span className="block text-[10px] font-bold text-fuchsia-600">Reply to {replySender}</span>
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
      {(blockedByMe || blockedMe) && <div className="min-h-0 flex-1 overflow-y-auto bg-[#fff7fb] px-3 py-5 sm:px-6"><p className="mx-auto max-w-md rounded-xl bg-amber-100 p-3 text-center text-sm text-amber-900">{blockedByMe ? "You blocked this student." : "This student has blocked you."} Messaging is disabled.</p></div>}
          </div>
    </section>

    <details className="mt-4 text-sm"><summary className="cursor-pointer text-slate-600">Report this student</summary><form action={reportStudentAction} className="card mt-2 space-y-2"><input type="hidden" name="reportedUserId" value={otherId}/><input type="hidden" name="conversationId" value={id}/><label className="block text-sm font-medium" htmlFor="report-reason">Reason</label><select id="report-reason" name="reason" className="input w-full" required><option value="">Choose a reason</option><option>Harassment or bullying</option><option>Threatening or abusive messages</option><option>Spam or scams</option><option>Inappropriate content</option><option>Other</option></select><textarea name="details" rows={3} maxLength={2000} className="input w-full" placeholder="Add details (optional)"/><button className="btn btn-sm" type="submit">Submit report</button></form></details>
  </Container>;
}
