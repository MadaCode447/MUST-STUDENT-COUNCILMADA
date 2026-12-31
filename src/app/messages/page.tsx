import Link from "next/link";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { Container, Empty, Flash } from "@/components/ui";

export const metadata = { title: "My Messages" };

export default async function MessagesPage({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string; q?: string }> }) {
  const params = await searchParams;
  const query = (params.q ?? "").trim().toLocaleLowerCase();
  const user = await requireUser();
  const memberships = await db.conversationMember.findMany({
    where: { userId: user.id },
    include: { conversation: { include: { messages: { orderBy: { createdAt: "desc" }, take: 1 } } } },
    orderBy: { joinedAt: "desc" },
  });
  const otherIds = [...new Set((await db.conversationMember.findMany({
    where: { conversationId: { in: memberships.map((m) => m.conversationId) }, userId: { not: user.id } },
    select: { userId: true },
  })).map((m) => m.userId))];
  const people = await db.user.findMany({ where: { id: { in: otherIds } }, select: { id: true, name: true, avatarUrl: true } });
  const peopleById = new Map(people.map((p) => [p.id, p]));
  const nicknames = await db.savedStudent.findMany({ where: { ownerId: user.id, studentId: { in: otherIds } }, select: { studentId: true, nickname: true } });
  const nicknameById = new Map(nicknames.map((entry) => [entry.studentId, entry.nickname]));
  const otherByConversation = await db.conversationMember.findMany({ where: { conversationId: { in: memberships.map((m) => m.conversationId) }, userId: { not: user.id } }, select: { conversationId: true, userId: true, typingUntil: true, recordingUntil: true } });
  const conversations = memberships.map((membership) => {
    const otherId = otherByConversation.find((m) => m.conversationId === membership.conversationId)?.userId;
    const person = otherId ? peopleById.get(otherId) : null;
    const peerPresence = otherByConversation.find((m) => m.conversationId === membership.conversationId);
    return { membership, person, nickname: otherId ? nicknameById.get(otherId) : undefined, last: membership.conversation.messages[0], typing: !!peerPresence?.typingUntil && peerPresence.typingUntil > new Date(), recording: !!peerPresence?.recordingUntil && peerPresence.recordingUntil > new Date() };
  }).filter(({ person, nickname, last }) => !query || (person?.name ?? "").toLocaleLowerCase().includes(query) || (nickname ?? "").toLocaleLowerCase().includes(query) || (last?.body || last?.mediaName || "Attachment").toLocaleLowerCase().includes(query)).sort((a, b) => (b.last?.createdAt.getTime() ?? b.membership.joinedAt.getTime()) - (a.last?.createdAt.getTime() ?? a.membership.joinedAt.getTime()));

  return <Container>
    <div className="mx-auto w-full max-w-5xl">
    <Flash {...params} />
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
      <div><p className="text-xs font-bold uppercase tracking-[.16em] text-[#1877f2]">MUST student community</p><h1 className="text-3xl font-bold tracking-tight text-[#1c1e21]">Chats</h1><p className="mt-1 text-sm text-[#65676b]">Messages and conversations</p></div>
      <div className="flex flex-wrap gap-2"><Link href="/students" className="btn">Find students</Link><Link href="/students/saved" className="btn btn-ghost">Saved students</Link><Link href="/messages/requests" className="btn btn-ghost">Requests</Link></div>
    </div>
    <section className="overflow-hidden rounded-2xl border border-[#e4e6eb] bg-white shadow-[0_2px_12px_rgba(0,0,0,.045)]">
      <div className="border-b border-[#e4e6eb] bg-white p-4">
        <form action="/messages" method="get" className="relative">
          <label htmlFor="chat-search" className="sr-only">Search chats</label>
          <i className="fa-solid fa-magnifying-glass absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <input id="chat-search" type="search" name="q" defaultValue={params.q ?? ""} placeholder="Search people or messages" className="w-full rounded-full border border-transparent bg-[#f0f2f5] py-3 pl-11 pr-4 text-sm text-[#1c1e21] outline-none transition placeholder:text-[#65676b] focus:border-[#1877f2] focus:bg-white focus:ring-2 focus:ring-blue-100" />
        </form>
      </div>
      <div className="divide-y divide-[#f0f2f5]">
        {conversations.map(({ membership, person, nickname, last, typing, recording }) => {
          const name = person?.name ?? "Student account";
          const initials = name.split(/\s+/).slice(0, 2).map((part) => part[0] ?? "").join("").toUpperCase();
          const unread = Boolean(last && last.senderId !== user.id && (!membership.lastReadAt || last.createdAt > membership.lastReadAt));
          return <Link key={membership.conversationId} href={"/messages/" + membership.conversationId} className="group flex items-center gap-3 px-4 py-3.5 transition hover:bg-[#f5f7fa] sm:px-5">
            <span className="relative grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-full bg-[#e7f3ff] text-sm font-bold text-[#0866ff]">
              {person?.avatarUrl ? <img src={person.avatarUrl} alt="" className="h-full w-full object-cover" /> : initials}
              {(unread || typing || recording) && <span className={"absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-white " + (typing || recording ? "bg-[#31a24c]" : "bg-[#1877f2]")} />}
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex items-center justify-between gap-3"><span className="truncate font-semibold text-[#050505]">{nickname ?? name}</span><span className="shrink-0 text-[11px] text-slate-400">{last ? last.createdAt.toLocaleDateString() : ""}</span></span>
              <span className="mt-1 flex items-center justify-between gap-3"><span className="truncate text-sm text-[#65676b]">{recording ? "Recording audio…" : typing ? "Typing…" : last ? (last.senderId === user.id ? "You: " : "") + (last.body || last.mediaName || "Attachment") : "Start your conversation"}</span>{unread && <span className="shrink-0 rounded-full bg-[#1877f2] px-2 py-0.5 text-[10px] font-semibold text-white">New</span>}</span>
            </span>
            <i className="fa-solid fa-chevron-right ml-1 text-xs text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-emerald-700" aria-hidden="true" />
          </Link>;
        })}
        {conversations.length === 0 && <div className="p-8 text-center"><Empty>{query ? "No chats match your search." : "You don't have any conversations yet. Find a student and send a message request to get started."}</Empty></div>}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#e4e6eb] bg-white px-4 py-3 text-xs text-[#65676b]"><span>{conversations.length} {conversations.length === 1 ? "conversation" : "conversations"}</span><Link href="/messages/settings" className="font-medium text-[#1877f2] hover:underline">Privacy settings</Link></div>
    </section>
    </div>
  </Container>;
}
