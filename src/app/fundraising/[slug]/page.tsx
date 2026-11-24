import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { db } from "@/lib/db";
import { getUser } from "@/lib/auth";
import { donateAction } from "@/actions/donate";
import { paymentsConfigured } from "@/lib/payments";
import { Check, Container, DemoTag, Field, Flash, Progress } from "@/components/ui";
import { fmtDate, mwk } from "@/lib/utils";

type P = { params: Promise<{ slug: string }>; searchParams: Promise<{ ok?: string; error?: string }> };

export async function generateMetadata({ params }: Pick<P, "params">): Promise<Metadata> {
  const c = await db.campaign.findUnique({ where: { slug: (await params).slug } });
  return c ? { title: c.title, description: c.objective.slice(0, 160) } : {};
}

export default async function CampaignPage({ params, searchParams }: P) {
  const { slug } = await params;
  const q = await searchParams;
  const c = await db.campaign.findUnique({ where: { slug }, include: { updates: { orderBy: { createdAt: "desc" } } } });
  if (!c || c.status === "DRAFT") notFound();
  const user = await getUser();
  const [sum, donors, count] = await Promise.all([
    db.donation.aggregate({ where: { campaignId: c.id, status: "CONFIRMED" }, _sum: { amount: true } }),
    // Acknowledge only donors who consented and are not anonymous.
    db.donation.findMany({ where: { campaignId: c.id, status: "CONFIRMED", isAnonymous: false, consentToAcknowledge: true, donorName: { not: null } }, orderBy: { confirmedAt: "desc" }, take: 30, select: { id: true, donorName: true } }),
    db.donation.count({ where: { campaignId: c.id, status: "CONFIRMED" } }),
  ]);
  const raised = Number(sum._sum.amount ?? 0);
  const open = c.status === "ACTIVE" && c.deadline > new Date();

  return (
    <Container className="max-w-4xl">
      <Flash {...q} />
      <h1 className="text-3xl font-bold">{c.title}{c.isDemo && <DemoTag />}</h1>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {c.coverUrl && <img src={c.coverUrl} alt="" className="mt-4 max-h-80 w-full rounded-xl object-cover" />}
      <div className="card mt-4">
        <Progress value={raised} max={Number(c.target)} />
        <p className="mt-2"><b>{mwk(raised)}</b> raised of {mwk(Number(c.target))} · {count} donation{count === 1 ? "" : "s"} · {open ? `ends ${fmtDate(c.deadline)}` : "campaign closed"}</p>
      </div>
      <section className="card mt-4"><h2 className="text-xl font-semibold">Objective</h2><p className="mt-1 whitespace-pre-line">{c.objective}</p>
        <h2 className="mt-4 text-xl font-semibold">Why we need the funds</h2><p className="mt-1 whitespace-pre-line">{c.reason}</p></section>

      {open && (
        <section className="card mt-4">
          <h2 className="text-xl font-semibold">Donate</h2>
          {!paymentsConfigured() ? (
            <p className="mt-2 text-sm text-amber-800">Online payments (Airtel Money, TNM Mpamba, bank) are not enabled yet. Please check back soon.</p>
          ) : (
            <form action={donateAction} className="mt-3 space-y-3">
              <input type="hidden" name="campaignId" value={c.id} /><input type="hidden" name="slug" value={c.slug} />
              <Field label="Amount (MWK)" name="amount" type="number" required />
              <Field label="Your name (for acknowledgement)" name="donorName" defaultValue={user?.name} />
              <Field label="Email (for receipt)" name="email" type="email" defaultValue={user?.email} />
              <Check name="anonymous" label="Donate anonymously" />
              <Check name="consent" label="You may publicly thank me by name (ignored if anonymous)" />
              <button className="btn btn-gold">Continue to secure payment</button>
              <p className="text-xs text-slate-500">You'll choose Airtel Money, TNM Mpamba or bank on the payment provider's secure page. We never see your PIN or card details.</p>
            </form>
          )}
        </section>
      )}

      {donors.length > 0 && <section className="card mt-4"><h2 className="text-xl font-semibold">Thank you to our donors</h2><p className="mt-1 text-sm text-slate-600">{donors.map((d) => d.donorName).join(", ")}</p></section>}
      {c.updates.length > 0 && <section className="mt-6"><h2 className="text-xl font-semibold">Campaign updates</h2>
        <div className="mt-2 space-y-3">{c.updates.map((u) => <div key={u.id} className="card"><h3 className="font-semibold">{u.title}</h3><p className="text-xs text-slate-400">{fmtDate(u.createdAt)}</p><p className="mt-1 whitespace-pre-line text-sm">{u.body}</p></div>)}</div></section>}
    </Container>
  );
}
