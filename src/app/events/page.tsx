import Link from "next/link";
import { db } from "@/lib/db";
import { Container, DemoTag, Empty, PageHeader } from "@/components/ui";
import { fmtDateTime } from "@/lib/utils";

export const metadata = { title: "Events" };

type Ev = Awaited<ReturnType<typeof db.event.findMany>>[number];
const Card = ({ e, tag }: { e: Ev; tag?: string }) => (
  <Link href={`/events/${e.id}`} className="card block overflow-hidden !p-0 hover:shadow-md">
    {/* eslint-disable-next-line @next/next/no-img-element */}
    {e.posterUrl ? <img src={e.posterUrl} alt="" className="h-40 w-full object-cover" /> : <div className="h-40 bg-gradient-to-br from-[#e8e8ed] to-[#f5f5f7]" />}
    <div className="p-4">
      {tag && <span className="badge">{tag}</span>}
      <h3 className="mt-1 text-lg font-semibold">{e.title}{e.isDemo && <DemoTag />}</h3>
      <p className="text-sm text-gold-600">{fmtDateTime(e.startsAt)}</p>
      <p className="text-sm text-slate-500">{e.venue}</p>
    </div>
  </Link>
);

export default async function Events() {
  const now = new Date();
  const all = await db.event.findMany({ where: { status: { in: ["PUBLISHED", "CANCELLED"] } }, orderBy: { startsAt: "asc" } });
  const ongoing = all.filter((e) => e.status === "PUBLISHED" && e.startsAt <= now && e.endsAt >= now);
  const upcoming = all.filter((e) => e.startsAt > now && e.status !== "CANCELLED");
  const past = all.filter((e) => e.endsAt < now || e.status === "CANCELLED").reverse();
  const Section = ({ title, items, tag }: { title: string; items: Ev[]; tag?: string }) => (
    <section className="mb-10">
      <h2 className="mb-4 text-2xl font-bold">{title}</h2>
      {items.length ? <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{items.map((e) => <Card key={e.id} e={e} tag={e.status === "CANCELLED" ? "Cancelled" : tag} />)}</div> : <Empty>Nothing here.</Empty>}
    </section>
  );
  return (
    <>
      <PageHeader title="Events & Activities" sub="Find something to do, RSVP, and relive the moments." />
      <Container>
        <Section title="Happening now" items={ongoing} tag="Ongoing" />
        <Section title="Upcoming" items={upcoming} />
        <Section title="Past events" items={past.slice(0, 12)} />
      </Container>
    </>
  );
}
