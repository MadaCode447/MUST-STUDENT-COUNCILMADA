import Link from "next/link";
import { db } from "@/lib/db";
import { DemoTag, Empty, Progress } from "@/components/ui";
import { fmtDate, fmtDateTime, mwk } from "@/lib/utils";

const Section = ({ eyebrow, title, href, linkText, tone = "white", children }: {
  eyebrow?: string; title: string; href?: string; linkText?: string; tone?: "white" | "grey"; children: React.ReactNode;
}) => (
  <section className={tone === "grey" ? "bg-must-50" : "bg-white"}>
    <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-10 lg:py-24">
      <div className="mb-9 flex flex-wrap items-end justify-between gap-3 scroll-reveal">
        <div>{eyebrow && <p className="eyebrow">{eyebrow}</p>}<h2 className="section-title mt-2">{title}</h2></div>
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
      {notices.length > 0 && <div className="notice-strip"><div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3 sm:px-6 lg:px-10"><span className="notice-label">University notices</span>{notices.map((n, i) => <span key={n.id}>{i > 0 && <span className="mx-2 opacity-40">·</span>}<Link href={`/news/${n.slug}`}>{n.title}</Link></span>)}</div></div>}

      <section className="sydney-hero">
        <div className="sydney-hero-image" role="img" aria-label="The Malawi University of Science and Technology campus" />
        <div className="sydney-hero-shade" />
        <div className="relative mx-auto flex min-h-[590px] max-w-7xl items-end px-4 pb-16 pt-24 sm:px-6 sm:pb-20 lg:min-h-[690px] lg:px-10">
          <div className="sydney-hero-content scroll-reveal">
            <p className="sydney-eyebrow"><span /> MALAWI UNIVERSITY OF SCIENCE AND TECHNOLOGY</p>
            <h1>Welcome to <span>MUST</span><br />Student Council</h1>
            <p className="sydney-hero-lede">Your voice. Your campus. Your future. We represent students, champion your interests and help build a university community where everyone can thrive.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/feedback" className="sydney-button sydney-button-light">Explore student services <span>↗</span></Link>
              <Link href="/leadership" className="sydney-button sydney-button-outline">Meet student leaders</Link>
            </div>
          </div>
          <div className="sydney-hero-index"><span>01</span> / STUDENT COMMUNITY</div>
        </div>
      </section>

      <section className="sydney-intro" id="about">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-16 sm:px-6 lg:grid-cols-[1.05fr_.95fr] lg:gap-20 lg:px-10 lg:py-24">
          <div className="scroll-reveal"><p className="eyebrow">A university community</p><h2 className="sydney-display">A place to learn.<br /><em>A community to belong to.</em></h2></div>
          <div className="scroll-reveal flex flex-col items-start justify-center"><p className="text-lg leading-relaxed text-slate-600">The MUST Student Council is the representative voice of students. We work to advance student welfare, strengthen campus life, encourage participation and connect students with the information and services they need.</p><Link href="/transparency" className="sydney-text-link mt-7">Discover the Council <span>↗</span></Link></div>
        </div>
      </section>

      <section className="sydney-feature-links">
        <div className="mx-auto grid max-w-7xl gap-0 px-4 sm:px-6 md:grid-cols-3 lg:px-10">
          <Link href="/elections" className="sydney-feature-link"><span>01 / PARTICIPATE</span><strong>Have your say</strong><small>Take part in student elections and decisions.</small><b>↗</b></Link>
          <Link href="/events" className="sydney-feature-link"><span>02 / CONNECT</span><strong>Campus life</strong><small>Find activities, gatherings and events.</small><b>↗</b></Link>
          <Link href="/feedback" className="sydney-feature-link"><span>03 / BE HEARD</span><strong>Share your voice</strong><small>Raise an issue or share an idea with the Council.</small><b>↗</b></Link>
        </div>
      </section>

      <Section tone="white" eyebrow="The latest" title="News, ideas and announcements" href="/news" linkText="View all news">
        <div className="sydney-news-grid">
          {news.length === 0 && <Empty>No announcements yet.</Empty>}
          {news.map((n, i) => <Link key={n.id} href={`/news/${n.slug}`} className={`sydney-news-card ${i === 0 ? "sydney-news-featured" : ""}`}>
            <div className="sydney-news-art"><span>{n.category.replace(/_/g, " ")}</span><b>{String(i + 1).padStart(2, "0")}</b></div>
            <div className="sydney-news-copy"><p>{fmtDate(n.publishedAt!)}</p><h3>{n.title}</h3><span>Read story ↗</span></div>
          </Link>)}
        </div>
      </Section>

      <section className="sydney-campus-band">
        <div className="sydney-campus-photo"><img src="/images/campus/dance.jpg" alt="MUST students celebrating campus culture" loading="lazy" /></div>
        <div className="sydney-campus-copy"><p className="eyebrow">Life at MUST</p><h2>Make your time here count.</h2><p>Discover the people, experiences and opportunities that make our campus more than a place to study.</p><Link href="/societies" className="sydney-text-link">Explore student life <span>↗</span></Link></div>
      </section>

      <Section tone="grey" eyebrow="What's on" title="Coming up on campus" href="/events" linkText="Explore all events">
        <div className="sydney-event-list">
          {events.length === 0 && <Empty>No upcoming events right now.</Empty>}
          {events.map((e) => <Link key={e.id} href={`/events/${e.id}`} className="sydney-event-row"><div className="sydney-event-date"><strong>{new Date(e.startsAt).toLocaleDateString("en-GB", { day: "2-digit" })}</strong><span>{new Date(e.startsAt).toLocaleDateString("en-GB", { month: "short" })}</span></div><div className="min-w-0 flex-1"><p>{fmtDateTime(e.startsAt)} · {e.venue}</p><h3>{e.title}{e.isDemo && <DemoTag />}</h3></div><span className="sydney-event-arrow">↗</span></Link>)}
        </div>
      </Section>

      {leaders.length > 0 && <Section tone="white" eyebrow="Your representatives" title="Meet the people who represent you" href="/leadership" linkText="Meet the full team">
        <div className="sydney-leaders-grid">{leaders.map((l) => <Link key={l.id} href="/leadership" className="sydney-leader-card">{l.photoUrl ? <img src={l.photoUrl} alt={l.name} loading="lazy" /> : <div className="sydney-leader-placeholder">{l.name[0]}</div>}<div><h3>{l.name}</h3><p>{l.position.title}</p></div></Link>)}</div>
      </Section>}

      <section className="sydney-service-section">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-10 lg:py-24">
          <div className="mb-10 max-w-2xl"><p className="eyebrow">Here to help</p><h2 className="section-title mt-2">Student services and support</h2><p className="mt-4 leading-relaxed text-slate-600">Find the right place to get support, connect with others and make your student experience better.</p></div>
          <div className="sydney-services-grid">
            <Link href="/lost-and-found" className="sydney-service-card service-lost"><span>01 / COMMUNITY SUPPORT</span><h3>Lost something?<br />Found something?</h3><p>Help reunite lost belongings with their owners through MUST Lost &amp; Found.</p><b>Visit Lost &amp; Found ↗</b></Link>
            <Link href="/feedback" className="sydney-service-card"><span>02 / STUDENT VOICE</span><h3>Feedback &amp; welfare</h3><p>Share concerns, suggestions and matters that affect student life.</p><b>Get in touch ↗</b></Link>
            <Link href="/documents" className="sydney-service-card"><span>03 / INFORMATION</span><h3>Student resources</h3><p>Access important documents, policies and Council information.</p><b>Browse resources ↗</b></Link>
          </div>
        </div>
      </section>

      {campaigns.length > 0 && <Section tone="white" eyebrow="Student opportunities" title="Ideas worth supporting" href="/fundraising" linkText="Explore opportunities">
        <div className="grid gap-5 md:grid-cols-2">{campaigns.map((c, i) => { const total = Number(raised[i]._sum.amount ?? 0); return <Link key={c.id} href={`/fundraising/${c.slug}`} className="card editorial-card"><h3 className="text-xl">{c.title}{c.isDemo && <DemoTag />}</h3><p className="my-3 text-sm leading-relaxed text-slate-600">{c.objective}</p><Progress value={total} max={Number(c.target)} /><p className="mt-2 text-sm"><b>{mwk(total)}</b> <span className="text-slate-500">of {mwk(Number(c.target))}</span></p></Link>; })}</div>
      </Section>}

      {openElection && <section className="sydney-election-cta"><div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-4 py-12 sm:px-6 md:flex-row md:items-center lg:px-10"><div><p>YOUR VOICE COUNTS</p><h2>Student elections are open.</h2><span>Take part and help shape the future of student representation.</span></div><Link href={`/elections/${openElection.id}`} className="sydney-button sydney-button-light">Vote now ↗</Link></div></section>}
    </>
  );
}
