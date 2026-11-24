import Link from "next/link";
import { db } from "@/lib/db";
import { Container, DemoTag, Empty, PageHeader, Progress } from "@/components/ui";
import { fmtDate, mwk } from "@/lib/utils";

export const metadata = { title: "Fundraising" };

export default async function Fundraising() {
  const campaigns = await db.campaign.findMany({ where: { status: { in: ["ACTIVE", "CLOSED"] } }, orderBy: [{ status: "asc" }, { deadline: "asc" }] });
  const sums = await db.donation.groupBy({ by: ["campaignId"], where: { status: "CONFIRMED" }, _sum: { amount: true } });
  const raised = new Map(sums.map((s) => [s.campaignId, Number(s._sum.amount ?? 0)]));
  return (
    <>
      <PageHeader title="Fundraising" sub="Support student initiatives. Every donation is tracked and reported transparently." />
      <Container>
        <div className="grid gap-4 md:grid-cols-2">
          {campaigns.length === 0 && <div className="md:col-span-2"><Empty>No campaigns yet.</Empty></div>}
          {campaigns.map((c) => (
            <Link key={c.id} href={`/fundraising/${c.slug}`} className="card block overflow-hidden !p-0 hover:shadow-md">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {c.coverUrl && <img src={c.coverUrl} alt="" className="h-40 w-full object-cover" />}
              <div className="p-5">
                <span className="badge">{c.status === "ACTIVE" && c.deadline > new Date() ? "Active" : "Closed"}</span>
                <h2 className="mt-2 text-xl font-semibold">{c.title}{c.isDemo && <DemoTag />}</h2>
                <p className="my-2 text-sm text-slate-600">{c.objective}</p>
                <Progress value={raised.get(c.id) ?? 0} max={Number(c.target)} />
                <p className="mt-1 text-sm">{mwk(raised.get(c.id) ?? 0)} raised of {mwk(Number(c.target))} · ends {fmtDate(c.deadline)}</p>
              </div>
            </Link>
          ))}
        </div>
      </Container>
    </>
  );
}
