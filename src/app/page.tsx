import Link from "next/link";
import { db } from "@/lib/db";
import { DemoTag, Empty, Progress } from "@/components/ui";
import { fmtDate, fmtDateTime, mwk } from "@/lib/utils";

const Section = ({ eyebrow, title, href, linkText, tone = "white", children }: {
  eyebrow?: string; title: string; href?: string; linkText?: string; tone?: "white" | "grey"; children: React.ReactNode;
}) => (
  <section className={tone === "grey" ? "bg-must-50" : "bg-white"}>
    <div className="mx-auto max-w-6xl px-4 py-20">
      <div className="mb-10 flex flex-wrap items-end justify-between gap-3">
        <div>
          {eyebrow && <p className="eyebrow">{eyebrow}</p>}
          <h2 className="section-title mt-1">{title}</h2>
        </div>
        {href && <Link href={href} className="text-base text-must-500 hover:underline">{linkText} ›</Link>}
      </div>
      {children}
    </div>
  </section>
);

export default async function Home() {
  const now = new Date();
  const [events, news, leaders, campaigns, notices, openElection] = await Promise.all([
    db.event.findMany({ where: { status: "PUBLISHED", endsAt: { gte: now } }, orderBy: { startsAt: "asc" }, take: 3 }),
    db.announcement.findMany({ where: { publishedAt: { not: null } }, orderBy: { publishedAt: "desc" }, take: 3 }),
    db.officeholder.findMany({ where: { featured: true, isCurrent: true }, include: { position: true }, take: 4 }),
    db.campaign.findMany({ where: { status: "ACTIVE", deadline: { gte: now } }, take: 2 }),
    db.announcement.findMany({ where: { publishedAt: { not: null }, OR: [{ isPinned: true }, { category: "EMERGENCY" }] }, orderBy: { publishedAt: "desc" }, take: 3 }),
    db.election.findFirst({ where: { isPublished: true, opensAt: { lte: now }, closesAt: { gte: now } } }),
  ]);
  const raised = await Promise.all(campaigns.map((c) => db.donation.aggregate({ where: { campaignId: c.id, status: "CONFIRMED" }, _sum: { amount: true } })));

  return (
    <>
      {notices.length > 0 && (
        <div className="bg-must-50 text-center text-sm text-neutral-700">
          <div className="mx-auto max-w-6xl px-4 py-2.5">
            <span className="font-semibold">Important</span>{" · "}
            {notices.map((n, i) => <span key={n.id}>{i > 0 && " · "}<Link className="text-must-500 hover:underline" href={`/news/${n.slug}`}>{n.title}</Link></span>)}
          </div>
        </div>
      )}

      {/* Hero */}
      <section className="hero-glow">
        <div className="mx-auto max-w-4xl px-4 pb-24 pt-20 text-center sm:pt-32">
          <p className="eyebrow">Malawi University of Science and Technology</p>
          <h1 className="mt-4 text-5xl font-semibold leading-[1.05] tracking-tight sm:text-7xl">
            Your voice.<br />Your council.
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-xl leading-relaxed text-neutral-500">
            Vote in elections, join events, support student initiatives and tell us what matters to you, all in one place.
          </p>
          <div className="mt-9 flex flex-wrap justify-center gap-3">
            <Link href={openElection ? `/elections/${openElection.id}` : "/elections"} className="btn !px-7 !py-3 !text-base">{openElection ? "Vote now" : "See elections"}</Link>
            <Link href="/events" className="btn btn-ghost !px-7 !py-3 !text-base">Upcoming events</Link>
          </div>
        </div>
        <div className="mx-auto max-w-6xl px-4 pb-24">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/images/campus/hero.jpg" alt="Students gathered at the pavilion on the MUST campus" className="aspect-[16/9] w-full rounded-[2rem] object-cover shadow-lift sm:aspect-[21/9]" fetchPriority="high" />
        </div>
      </section>

      {/* Quick links */}
      <section className="bg-must-50">
        <div className="mx-auto grid max-w-6xl gap-4 px-4 py-14 sm:grid-cols-2 lg:grid-cols-4" aria-label="Quick links">
          {[["/elections", "Vote", "Elections and verified results"], ["/events", "Events", "RSVP to what's on"], ["/register", "Register", "Verify as a MUST student"], ["/feedback", "Student services", "Complaints and suggestions"]].map(([h, t, d]) => (
            <Link key={h} href={h} className="card !p-7">
              <h2 className="text-xl">{t}</h2>
              <p className="mt-1.5 text-sm text-neutral-500">{d}</p>
              <p className="mt-5 text-sm text-must-500">Open ›</p>
            </Link>
          ))}
        </div>
      </section>

      {/* About */}
      <section className="bg-white">
        <div className="mx-auto max-w-3xl px-4 py-24 text-center">
          <p className="eyebrow">About the Council</p>
          <p className="mt-4 text-2xl font-medium leading-snug tracking-tight sm:text-3xl">
            The Student Council represents every student at MUST: advocating on academic and welfare issues, organising sports, social and cultural life, and keeping leadership open and accountable.
          </p>
          {/* TODO(admin): replace with the Council's official welcome message and mission statement. */}
        </div>
      </section>

      {/* Life at MUST: photo gallery */}
      <section className="bg-must-50">
        <div className="mx-auto max-w-6xl px-4 py-20">
          <p className="eyebrow">Life at MUST</p>
          <h2 className="section-title mt-1">Where excellence reigns</h2>
          <div className="mt-10 grid auto-rows-[200px] grid-cols-2 gap-4 md:auto-rows-[240px] md:grid-cols-4">
            {[
              ["dance", "MUST cultural dance troupe performing on stage", "col-span-2 row-span-2"],
              ["drones", "Students presenting drone technology to visitors", "col-span-2"],
              ["auditorium", "Guests and students at a lecture hall event", ""],
              ["lobby", "Students in the library lobby", ""],
              ["stairs", "Group photo on the steps of a campus building", "col-span-2"],
              ["src", "A student representative at an assembly", "col-span-2"],
            ].map(([f, alt, span]) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={f} src={`/images/campus/${f}.jpg`} alt={alt} loading="lazy" className={`h-full w-full rounded-3xl object-cover shadow-soft transition duration-500 hover:scale-[1.01] hover:shadow-lift ${span}`} />
            ))}
          </div>
        </div>
      </section>

      <Section tone="white" eyebrow="What's on" title="Upcoming events" href="/events" linkText="All events">
        <div className="grid gap-5 md:grid-cols-3">
          {events.length === 0 && <div className="md:col-span-3"><Empty>No upcoming events right now.</Empty></div>}
          {events.map((e) => (
            <Link key={e.id} href={`/events/${e.id}`} className="card !p-7">
              <p className="text-xs font-medium uppercase tracking-wide text-must-500">{fmtDateTime(e.startsAt)}</p>
              <h3 className="mt-2 text-xl">{e.title}{e.isDemo && <DemoTag />}</h3>
              <p className="mt-1 text-sm text-neutral-500">{e.venue}</p>
            </Link>
          ))}
        </div>
      </Section>

      <Section tone="grey" eyebrow="Stay informed" title="Latest news" href="/news" linkText="All news">
        <div className="grid gap-5 md:grid-cols-3">
          {news.length === 0 && <div className="md:col-span-3"><Empty>No announcements yet.</Empty></div>}
          {news.map((n) => (
            <Link key={n.id} href={`/news/${n.slug}`} className="card !p-7">
              <span className="badge">{n.category.toLowerCase()}</span>
              <h3 className="mt-3 text-xl">{n.title}</h3>
              <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-neutral-500">{n.body}</p>
              <p className="mt-4 text-xs text-neutral-400">{fmtDate(n.publishedAt!)}</p>
            </Link>
          ))}
        </div>
      </Section>

      {leaders.length > 0 && (
        <Section tone="white" eyebrow="Meet your representatives" title="Council leaders" href="/leadership" linkText="Full leadership">
          <div className="grid grid-cols-2 gap-5 md:grid-cols-4">
            {leaders.map((l) => (
              <div key={l.id} className="card text-center">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {l.photoUrl ? <img src={l.photoUrl} alt={l.name} className="mx-auto h-28 w-28 rounded-full object-cover" /> : <div className="mx-auto grid h-28 w-28 place-items-center rounded-full bg-must-50 text-3xl font-semibold text-neutral-400">{l.name[0]}</div>}
                <h3 className="mt-4 text-lg">{l.name}</h3><p className="text-sm text-neutral-500">{l.position.title}</p>
              </div>
            ))}
          </div>
        </Section>
      )}

      {campaigns.length > 0 && (
        <Section tone="grey" eyebrow="Make a difference" title="Active fundraising" href="/fundraising" linkText="All campaigns">
          <div className="grid gap-5 md:grid-cols-2">
            {campaigns.map((c, i) => {
              const r = Number(raised[i]._sum.amount ?? 0);
              return (
                <Link key={c.id} href={`/fundraising/${c.slug}`} className="card !p-8">
                  <h3 className="text-xl">{c.title}{c.isDemo && <DemoTag />}</h3>
                  <p className="my-3 text-sm leading-relaxed text-neutral-500">{c.objective}</p>
                  <Progress value={r} max={Number(c.target)} />
                  <p className="mt-2 text-sm"><b>{mwk(r)}</b> <span className="text-neutral-500">of {mwk(Number(c.target))}</span></p>
                </Link>
              );
            })}
          </div>
        </Section>
      )}
    </>
  );
}
