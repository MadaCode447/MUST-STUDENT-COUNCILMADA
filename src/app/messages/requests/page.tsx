import Link from "next/link";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { Container, Empty, Flash } from "@/components/ui";
import { fmtDateTime } from "@/lib/utils";
import { respondToMessageRequestAction } from "@/actions/messaging";

export const metadata = { title: "Message Requests" };

export default async function MessageRequestsPage({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const params = await searchParams;
  const user = await requireUser();
  const [incoming, outgoing] = await Promise.all([
    db.messageRequest.findMany({ where: { recipientId: user.id, status: "PENDING" }, orderBy: { createdAt: "desc" } }),
    db.messageRequest.findMany({ where: { senderId: user.id, status: "PENDING" }, orderBy: { createdAt: "desc" } }),
  ]);
  const ids = [...new Set([...incoming.map(r=>r.senderId), ...outgoing.map(r=>r.recipientId)])];
  const people = await db.user.findMany({ where: { id: { in: ids } }, select: { id: true, name: true, avatarUrl: true, programme: true } });
  const byId = new Map(people.map(p=>[p.id,p]));
  return <Container>
    <Flash {...params} />
    <div className="flex flex-wrap items-end justify-between gap-3"><div><h1 className="text-3xl font-bold">Message Requests</h1><p className="mt-1 text-sm text-slate-600">You decide which students can start a conversation with you.</p></div><Link href="/messages" className="btn btn-ghost">My messages</Link></div>
    <h2 className="mt-7 text-xl font-bold">Received requests ({incoming.length})</h2>
    <div className="mt-3 space-y-3">
      {incoming.map(r=>{const p=byId.get(r.senderId); return <article key={r.id} className="card">
        <div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="font-semibold">{p?.name ?? "Student account"}</h3><p className="text-xs text-slate-500">{p?.programme ?? "MUST student"} · {fmtDateTime(r.createdAt)}</p></div><span className="badge">Awaiting your decision</span></div>
        <p className="mt-3 whitespace-pre-wrap text-sm">{r.introduction}</p>
        <div className="mt-4 flex gap-2">
          <form action={respondToMessageRequestAction}><input type="hidden" name="requestId" value={r.id}/><input type="hidden" name="decision" value="accept"/><button className="btn btn-sm" type="submit">Accept</button></form>
          <form action={respondToMessageRequestAction}><input type="hidden" name="requestId" value={r.id}/><input type="hidden" name="decision" value="decline"/><button className="btn btn-sm btn-ghost" type="submit">Decline</button></form>
        </div>
      </article>})}
      {incoming.length===0 && <Empty>You have no pending message requests.</Empty>}
    </div>
    <h2 className="mt-8 text-xl font-bold">Requests you sent ({outgoing.length})</h2>
    <div className="mt-3 space-y-2">
      {outgoing.map(r=><div key={r.id} className="card !p-3 text-sm"><b>{byId.get(r.recipientId)?.name ?? "Student account"}</b><p className="mt-1 text-slate-600">{r.introduction}</p><p className="mt-1 text-xs text-slate-400">Sent {fmtDateTime(r.createdAt)} · Waiting for acceptance</p></div>)}
      {outgoing.length===0 && <Empty>You haven't sent any pending requests.</Empty>}
    </div>
  </Container>;
}
