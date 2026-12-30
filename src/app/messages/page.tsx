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
  const otherByConversation = await db.conversationMember.findMany({ where: { conversationId: { in: memberships.map((m) => m.conversationId) }, userId: { not: user.id } }, select: { conversationId: true, userId: true } });
  const conversations = memberships.map((membership) => {
    const otherId = otherByConversation.find((m) => m.conversationId === membership.conversationId)?.userId;
    const person = otherId ? peopleById.get(otherId) : null;
    return { membership, person, nickname: otherId ? nicknameById.get(otherId) : undefined, last: membership.conversation.messages[0] };
  }).filter(({ person, nickname, last }) => !query || (person?.name ?? "").toLocaleLowerCase().includes(query) || (nickname ?? "").toLocaleLowerCase().includes(query) || (last?.body ?? last?.mediaName ?? "").toLocaleLowerCase().includes(query));

  return <Container>
    <Flash {...params} />
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
      <div><p className="text-sm font-semibold uppercase tracking-wider text-must-700">Private chats</p><h1 className="text-3xl font-bold">Messages</h1><p className="mt-1 text-sm text-slate-500">Your conversations with other MUST students.</p></div>
      <div className="flex flex-wrap gap-2"><Link href="/students" className="btn">Find students</Link><Link href="/students/saved" className="btn btn-ghost">Saved students</Link><Link href="/messages/requests" className="btn btn-ghost">Requests</Link></div>
    </div>
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="border-b border-slate-200 bg-slate-50/80 p-4">
        <form action="/messages" method="get" className="relative">
          <label htmlFor="chat-search" className="sr-only">Search chats</label>
          <i className="fa-solid fa-magnifying-glass absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <input id="chat-search" type="search" name="q" defaultValue={params.q ?? ""} placeholder="Search people or messages" className="w-full rounded-full border border-slate-200 bg-white py-3 pl-11 pr-4 text-sm outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100" />
        </form>
      </div>
      <div className="divide-y divide-slate-100">
        {conversations.map(({ membership, person, nickname, last }) => {
          const name = person?.name ?? "Student account";
          const initials = name.split(/\s+/).slice(0, 2).map((part) => part[0] ?? "").join("").toUpperCase();
          const unread = Boolean(last && last.senderId !== user.id && (!membership.lastReadAt || last.createdAt > membership.lastReadAt));
          return <Link key={membership.conversationId} href={"/messages/" + membership.conversationId} className="group flex items-center gap-3 px-4 py-4 transition hover:bg-emerald-50/60 sm:px-5">
            <span className="relative grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-full bg-emerald-100 text-sm font-bold text-emerald-800">
              {person?.avatarUrl ? <img src={person.avatarUrl} alt="" className="h-full w-full object-cover" /> : initials}
              {unread && <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-white bg-emerald-500" />}
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex items-center justify-between gap-3"><span className="truncate font-semibold text-slate-900">{nickname ?? name}</span><span className="shrink-0 text-[11px] text-slate-400">{last ? last.createdAt.toLocaleDateString() : ""}</span></span>
              <span className="mt-1 flex items-center justify-between gap-3"><span className="truncate text-sm text-slate-500">{last ? (last.senderId === user.id ? "You: " : "") + last.body : "Start your conversation"}</span>{unread && <span className="shrink-0 rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-semibold text-white">New</span>}</span>
            </span>
            <i className="fa-solid fa-chevron-right ml-1 text-xs text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-emerald-700" aria-hidden="true" />
          </Link>;
        })}
        {conversations.length === 0 && <div className="p-8 text-center"><Empty>{query ? "No chats match your search." : "You don't have any conversations yet. Find a student and send a message request to get started."}</Empty></div>}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/70 px-4 py-3 text-xs text-slate-500"><span>{conversations.length} {conversations.length === 1 ? "conversation" : "conversations"}</span><Link href="/messages/settings" className="font-medium text-emerald-700 hover:underline">Privacy settings</Link></div>
    </section>
  </Container>;
}
