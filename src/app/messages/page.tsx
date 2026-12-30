import Link from "next/link";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { Container, Empty, Flash } from "@/components/ui";
import { fmtDateTime } from "@/lib/utils";

export const metadata = { title: "My Messages" };

export default async function MessagesPage({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const params = await searchParams;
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
  const otherByConversation = await db.conversationMember.findMany({ where: { conversationId: { in: memberships.map((m) => m.conversationId) }, userId: { not: user.id } }, select: { conversationId: true, userId: true } });

  return <Container>
    <Flash {...params} />
    <div className="flex flex-wrap items-end justify-between gap-3"><div><h1 className="text-3xl font-bold">My Messages</h1><p className="mt-1 text-sm text-slate-600">Your accepted private conversations.</p></div><div className="flex gap-2"><Link href="/students" className="btn">Find students</Link><Link href="/messages/requests" className="btn btn-ghost">Requests</Link></div></div>
    <div className="mt-5 space-y-2">
      {memberships.map((membership) => {
        const otherId = otherByConversation.find((m) => m.conversationId === membership.conversationId)?.userId;
        const person = otherId ? peopleById.get(otherId) : null;
        const last = membership.conversation.messages[0];
        return <Link key={membership.conversationId} href={"/messages/"+membership.conversationId} className="card flex items-center justify-between gap-3 !p-4 hover:shadow-md">
          <div className="min-w-0"><p className="font-semibold">{person?.name ?? "Student account"}</p><p className="truncate text-sm text-slate-600">{last ? (last.senderId === user.id ? "You: " : "") + last.body : "No messages yet"}</p></div>
          <span className="shrink-0 text-xs text-slate-400">{last ? fmtDateTime(last.createdAt) : ""}</span>
        </Link>;
      })}
      {memberships.length === 0 && <Empty>You don't have any conversations yet. Find a student and send a message request to get started.</Empty>}
    </div>
  </Container>;
}
