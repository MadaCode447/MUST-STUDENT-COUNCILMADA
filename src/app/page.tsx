import Link from "next/link";
import { db } from "@/lib/db";
import { DemoTag, Empty, Progress } from "@/components/ui";
import { fmtDate, fmtDateTime, mwk } from "@/lib/utils";

const Section = ({ eyebrow, title, href, linkText, tone = "white", children }: {
  eyebrow?: string; title: string; href?: string; linkText?: string; tone?: "white" | "grey"; children: React.ReactNode;
}) => (
  <section className={tone === "grey" ? "bg-must-50" : "bg-white"}>
    <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:py-24">
      <div className="mb-10 flex flex-wrap items-end justify-between gap-3 scroll-reveal">
        <div>
          {eyebrow && <p className="eyebrow">{eyebrow}</p>}
          <h2 className="section-title mt-2">{title}</h2>
        </div>
        {href && <Link href={href} className="section-link">{linkText} <span aria-hidden="true">↗</span></Link>}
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
        <div className="notice-strip">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3 sm:px-6">
            <span className="notice-label">Latest notice</span>
            {notices.map((n, i) => <span key={n.id}>{i > 0 && <span className="mx-2 opacity-40">·</span>}<Link href={`/news/${n.slug}`}>{n.title}</Link></span>)}
          </div>
        </div>
      )}

      {/* PayPal-inspired editorial hero, using the Council's existing campus image. */}
      <section className="home-hero">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 pb-16 pt-16 sm:px-6 sm:pt-20 lg:grid-cols-[.92fr_1.08fr] lg:gap-10 lg:pb-24 lg:pt-24">
          <div className="hero-copy scroll-reveal">
            <p className="hero-kicker"><span className="hero-kicker-dot" /> THE OFFICIAL MUST STUDENT COUNCIL PLATFORM</p>
            <h1 className="hero-title mt-6">Student life.<br /><span>Moving forward.</span></h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-slate-600 sm:text-xl">
              Your voice shapes our university. Stay informed, take part in decisions, discover opportunities and make your time at MUST count.
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Link href={openElection ? `/elections/${openElection.id}` : "/elections"} className="btn hero-primary">{openElection ? "Cast your vote" : "Explore elections"} <span aria-hidden="true">↗</span></Link>
              <Link href="/events" className="btn btn-ghost hero-secondary">Discover campus life</Link>
            </div>
            <div className="hero-proof mt-10">
              <span className="hero-proof-mark">M</span>
              <span><strong>One student community</strong><small>Connected, represented and heard.</small></span>
            </div>
          </div>

          <div className="hero-visual scroll-reveal">
            <div className="hero-image-frame">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/images/campus/hero.jpg" alt="Students gathered at the pavilion on the MUST campus" fetchPriority="high" />
              <div className="hero-image-shade" />
              <div className="hero-image-top"><span className="live-dot" /> LIFE AT MUST</div>
              <div className="hero-image-caption">
                <span className="hero-caption-label">A campus. A community. A future.</span>
                <strong>Make your mark.</strong>
              </div>
              <div className="hero-image-index">01 <span>/</span> 04</div>
            </div>
            <div className="hero-float-card hero-float-top"><span className="float-icon">✳</span><span><strong>Your voice matters</strong><small>Be part of the conversation</small></span></div>
            <div className="hero-float-card hero-float-bottom"><span className="float-icon float-icon-light">↗</span><span><strong>Get involved</strong><small>Ideas become action here</small></span></div>
          </div>
        </div>
        <div className="hero-bottom-line"><span>REPRESENTATION</span><span>·</span><span>COMMUNITY</span><span>·</span><span>OPPORTUNITY</span><span>·</span><span>PROGRESS</span></div>
      </section>

      {/* Quick routes */}
      <section className="quick-section">
        <div className="mx-auto grid max-w-6xl grid-cols-1 gap-3 px-4 py-8 sm:grid-cols-2 sm:px-6 lg:grid-cols-4">
          {[
            ["/elections", "01", "Have your say", "Vote and follow election updates", "↗"],
            ["/events", "02", "Be part of it", "Find events happening on campus", "↗"],
            ["/societies", "03", "Find your people", "Explore student societies", "↗"],
            ["/feedback", "04", "Speak up", "Share feedback with your council", "↗"],
          ].map(([href, number, title, description, arrow]) => (
            <Link key={href} href={href} className="quick-link-card scroll-reveal">
              <span className="quick-number">{number}</span>
              <span className="quick-content"><strong>{title}</strong><small>{description}</small></span>
              <span className="quick-arrow">{arrow}</span>
            </Link>
          ))}
        </div>
      </section>

      {/* Council purpose */}
      <section className="bg-white">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-20 sm:px-6 lg:grid-cols-2 lg:gap-20 lg:py-28">
          <div className="scroll-reveal">
            <p className="eyebrow">The Council is here for you</p>
            <h2 className="section-title mt-3 max-w-xl">A stronger student experience starts with being heard.</h2>
          </div>
          <div className="scroll-reveal">
            <p className="text-lg leading-relaxed text-slate-600">
              The Student Council represents every student at MUST: advocating on academic and welfare issues, organising sports, social and cultural life, and keeping leadership open and accountable.
            </p>
            <Link href="/leadership" className="inline-flex items-center gap-3 font-semibold text-emerald-800 hover:text-emerald-600 mt-7">Meet your representatives <span>↗</span></Link>
          </div>
        </div>
      </section>

      {/* Campus imagery */}
      <section className="campus-section">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:py-24">
          <div className="mb-10 flex flex-wrap items-end justify-between gap-4 scroll-reveal">
            <div><p className="eyebrow">Life at MUST</p><h2 className="section-title mt-2">More than a place to study.</h2></div>
            <p className="max-w-sm text-slate-600">The people, ideas and moments that make our campus a community.</p>
          </div>
          <div className="campus-mosaic">
            {[
              ["dance", "MUST cultural dance troupe performing on stage", "mosaic-tall", "Culture, shared"],
              ["drones", "Students presenting drone technology to visitors", "mosaic-wide", "Ideas in motion"],
              ["auditorium", "Guests and students at a lecture hall event", "", "Together we learn"],
              ["lobby", "Students in the library lobby", "", "Spaces to connect"],
              ["stairs", "Group photo on the steps of a campus building", "mosaic-wide", "One community"],
              ["src", "A student representative at an assembly", "", "Student voices"],
            ].map(([file, alt, shape, caption]) => (
              <figure key={file} className={`mosaic-item ${shape} scroll-reveal`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/images/campus/${file}.jpg`} alt={alt} loading="lazy" />
                <figcaption>{caption}</figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      <Section tone="white" eyebrow="What's happening" title="Find your next moment" href="/events" linkText="View all events">
        <div className="grid gap-5 md:grid-cols-3">
          {events.length === 0 && <div className="md:col-span-3"><Empty>No upcoming events right now.</Empty></div>}
          {events.map((e) => (
            <Link key={e.id} href={`/events/${e.id}`} className="card editorial-card scroll-reveal">
              <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">{fmtDateTime(e.startsAt)}</p>
              <h3 className="mt-3 text-xl">{e.title}{e.isDemo && <DemoTag />}</h3>
              <p className="mt-2 text-sm text-slate-500">{e.venue}</p>
              <span className="card-arrow">↗</span>
            </Link>
          ))}
        </div>
      </Section>

      <Section tone="grey" eyebrow="From your council" title="News and updates" href="/news" linkText="All announcements">
        <div className="grid gap-5 md:grid-cols-3">
          {news.length === 0 && <div className="md:col-span-3"><Empty>No announcements yet.</Empty></div>}
          {news.map((n) => (
            <Link key={n.id} href={`/news/${n.slug}`} className="card editorial-card scroll-reveal">
              <span className="badge badge-accent">{n.category.toLowerCase()}</span>
              <h3 className="mt-4 text-xl">{n.title}</h3>
              <p className="mt-3 line-clamp-3 text-sm leading-relaxed text-slate-600">{n.body}</p>
              <p className="mt-5 text-xs text-slate-400">{fmtDate(n.publishedAt!)}</p>
              <span className="card-arrow">↗</span>
            </Link>
          ))}
        </div>
      </Section>

      {leaders.length > 0 && (
        <Section tone="white" eyebrow="The people who represent you" title="Meet your council leaders" href="/leadership" linkText="Meet the full team">
          <div className="grid grid-cols-2 gap-5 md:grid-cols-4">
            {leaders.map((l) => (
              <div key={l.id} className="card leader-card text-center scroll-reveal">
                {l.photoUrl ? <img src={l.photoUrl} alt={l.name} className="mx-auto h-28 w-28 rounded-full object-cover" /> : <div className="mx-auto grid h-28 w-28 place-items-center rounded-full bg-emerald-50 text-3xl font-semibold text-emerald-800">{l.name[0]}</div>}
                <h3 className="mt-4 text-lg">{l.name}</h3><p className="mt-1 text-sm text-slate-500">{l.position.title}</p>
              </div>
            ))}
          </div>
        </Section>
      )}

      {campaigns.length > 0 && (
        <Section tone="grey" eyebrow="Make an impact" title="Support a student initiative" href="/fundraising" linkText="Explore campaigns">
          <div className="grid gap-5 md:grid-cols-2">
            {campaigns.map((c, i) => {
              const total = Number(raised[i]._sum.amount ?? 0);
              return (
                <Link key={c.id} href={`/fundraising/${c.slug}`} className="card editorial-card scroll-reveal">
                  <h3 className="text-xl">{c.title}{c.isDemo && <DemoTag />}</h3>
                  <p className="my-3 text-sm leading-relaxed text-slate-600">{c.objective}</p>
                  <Progress value={total} max={Number(c.target)} />
                  <p className="mt-2 text-sm"><b>{mwk(total)}</b> <span className="text-slate-500">of {mwk(Number(c.target))}</span></p>
                  <span className="card-arrow">↗</span>
                </Link>
              );
            })}
          </div>
        </Section>
      )}
    </>
  );
}
