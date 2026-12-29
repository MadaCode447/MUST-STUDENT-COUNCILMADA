import Link from "next/link";
import { db } from "@/lib/db";
import { DemoTag, Empty, Progress } from "@/components/ui";
import { fmtDate, fmtDateTime, mwk } from "@/lib/utils";
import { Icon } from "@/components/Icon";
import { SeasonalCelebration } from "@/components/SeasonalCelebration";

const Section = ({ eyebrow, title, href, linkText, children }: {
  eyebrow?: string; title: string; href?: string; linkText?: string; children: React.ReactNode;
}) => (
  <section className="hull-section">
    <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-10 lg:py-20">
      <div className="mb-9 flex flex-wrap items-end justify-between gap-4">
        <div>{eyebrow && <p className="hull-kicker">{eyebrow}</p>}<h2 className="hull-section-title mt-2">{title}</h2></div>
        {href && <Link href={href} className="hull-more">{linkText} <span>↗</span></Link>}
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
      {notices.length > 0 && <div className="hull-notice"><div className="hull-notice-inner mx-auto max-w-7xl px-4 sm:px-6 lg:px-10"><div className="hull-notice-label"><Icon name="bell" /> <span>CAMPUS NOTICE</span></div><Link className="hull-notice-title" href={`/news/${notices[0].slug}`}>{notices[0].title}</Link><Link className="hull-notice-action" href="/news">View notice <Icon name="arrow-up-right" /> </Link></div></div>}

      <section className="must-home-hero relative overflow-hidden">
        <SeasonalCelebration />
        <div className="must-home-hero-shade" />
        <div className="relative mx-auto flex min-h-[480px] max-w-7xl items-center px-5 py-20 sm:px-8 lg:min-h-[590px] lg:px-12">
          <div className="must-home-hero-copy">
            <p className="must-home-overline">MALAWI UNIVERSITY OF SCIENCE AND TECHNOLOGY</p>
            <h1>Where every<br /><span>student voice</span><br />matters.</h1>
            <p>The official platform of the MUST Student Council — representing students, strengthening campus life and turning your concerns into action.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/leadership" className="must-home-primary">Meet your student leaders <span>↗</span></Link>
              <Link href="/events" className="must-home-secondary">Explore campus life</Link>
            </div>
          </div>
          <div className="must-home-motto">WHERE EXCELLENCE REIGNS</div>
        </div>
      </section>

      <section className="hull-intro">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-16 sm:px-6 lg:grid-cols-[1.1fr_.9fr] lg:gap-16 lg:px-10 lg:py-20">
          <div><p className="hull-kicker">WHO WE ARE</p><h2>One campus.<br /><span>One student voice.</span></h2></div>
          <div className="flex flex-col items-start justify-center"><p className="text-lg leading-relaxed">We represent students and work to make campus life better. Find the information you need, take part in decisions, connect with your community and help shape the future of MUST.</p><Link href="/transparency" className="hull-more mt-7">About the Council <span>↗</span></Link></div>
        </div>
      </section>

      <section className="hull-action-band">
        <div className="mx-auto grid max-w-7xl md:grid-cols-3">
          <Link href="/elections" className="hull-action-tile"><span>01 / TAKE PART</span><strong>Your vote matters</strong><small>Have a say in who represents you.</small><b>↗</b></Link>
          <Link href="/feedback" className="hull-action-tile"><span>02 / SPEAK UP</span><strong>We want to hear you</strong><small>Share feedback, ideas and concerns.</small><b>↗</b></Link>
          <Link href="/societies" className="hull-action-tile"><span>03 / GET INVOLVED</span><strong>Find your people</strong><small>Discover societies and campus activities.</small><b>↗</b></Link>
        </div>
      </section>

      <Section eyebrow="THE LATEST" title="What's happening at MUST" href="/news" linkText="All news and updates">
        <div className="hull-news-grid">
          {news.length === 0 && <Empty>No announcements yet.</Empty>}
          {news.map((n, i) => <Link key={n.id} href={`/news/${n.slug}`} className={`hull-news-card hull-news-${i + 1}`}>
            <div className="hull-news-image">{n.imageUrl && <img src={n.imageUrl} alt={`${n.title} announcement`} loading="lazy" />}<span>{n.category.replace(/_/g, " ")}</span></div>
            <div className="hull-news-content"><p>{fmtDate(n.publishedAt!)}</p><h3>{n.title}</h3><strong>Read more ↗</strong></div>
          </Link>)}
        </div>
      </Section>

      <section className="hull-feature">
        <div className="hull-feature-image"><img src="/images/campus/dance.jpg" alt="MUST students enjoying campus life" loading="lazy" /></div>
        <div className="hull-feature-content"><p className="hull-kicker">LIFE AT MUST</p><h2>More than a place to study.</h2><p>Campus life is built by the people, ideas and experiences we share. Find your community and make every moment count.</p><Link href="/societies" className="hull-button hull-button-blue">Discover student life ↗</Link></div>
      </section>

      <section className="hull-societies-feature">
        <div className="mx-auto grid max-w-7xl items-center gap-8 px-4 py-12 sm:px-6 md:grid-cols-[1fr_auto] lg:px-10 lg:py-16">
          <div><p className="hull-societies-kicker">FIND YOUR COMMUNITY</p><h2>There’s a society for you.</h2><p>Meet people who share your interests, discover new passions and get involved in campus life. Explore the societies at MUST and find where you belong.</p></div>
          <Link href="/societies" className="hull-societies-button">Explore all societies <span>↗</span></Link>
        </div>
      </section>

      <Section eyebrow="SAVE THE DATE" title="Events and activities" href="/events" linkText="See all events">
        <div className="hull-events">
          {events.length === 0 && <Empty>No upcoming events right now.</Empty>}
          {events.map((e) => <Link key={e.id} href={`/events/${e.id}`} className="hull-event-row"><div className="hull-date"><strong>{new Date(e.startsAt).toLocaleDateString("en-GB", { day: "2-digit" })}</strong><span>{new Date(e.startsAt).toLocaleDateString("en-GB", { month: "short" })}</span></div><div className="min-w-0 flex-1"><p>{fmtDateTime(e.startsAt)} · {e.venue}</p><h3>{e.title}{e.isDemo && <DemoTag />}</h3></div><b>↗</b></Link>)}
        </div>
      </Section>

      {leaders.length > 0 && <section className="hull-leadership"><div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-10 lg:py-20"><div className="mb-9 flex flex-wrap items-end justify-between gap-4"><div><p className="hull-kicker hull-kicker-light">THE PEOPLE BEHIND THE VOICE</p><h2 className="hull-section-title text-white">Meet your student leaders</h2></div><Link href="/leadership" className="hull-more hull-more-light">View the full team ↗</Link></div><div className="hull-leaders">{leaders.map((l) => <Link key={l.id} href={`/leadership/${l.id}`} className="hull-leader">{l.photoUrl ? <img src={l.photoUrl} alt={l.name} loading="lazy" /> : <div className="hull-leader-placeholder">{l.name[0]}</div>}<div><h3 className="font-extrabold tracking-tight">{l.name}</h3><p>{l.position.title}</p>{l.statement && <p className="mt-1 line-clamp-2 text-xs opacity-80">{l.statement}</p>}</div></Link>)}</div></div></section>}

      <Section eyebrow="HERE WHEN YOU NEED US" title="Student services">
        <div className="hull-services">
          <Link href="/lost-and-found" className="hull-service hull-service-featured"><Icon name="folder" className="mb-4 text-3xl text-must-600" /><span>COMMUNITY SUPPORT</span><h3>Lost something?<br />Let's find it.</h3><p>Report lost or found belongings and help reunite students with their property.</p><strong>Go to Lost &amp; Found ↗</strong></Link>
          <Link href="/welfare" className="hull-service"><Icon name="bed" className="mb-4 text-3xl text-must-600" /><span>ACCOMMODATION SUPPORT</span><h3>Accommodation &amp; welfare</h3><p>Report accommodation and welfare concerns, whether you live on or off campus.</p><strong>Get accommodation support ↗</strong></Link>
          <Link href="/hostels" className="hull-service"><Icon name="building" className="mb-4 text-3xl text-must-600" /><span>HOSTEL ASSESSMENT &amp; GUIDE</span><h3>Find a verified hostel</h3><p>Explore hostel listings, review accommodation information and access the MUST SRC hostel assessment guide.</p><strong>Explore hostels ↗</strong></Link>
          <Link href="/academic-affairs" className="hull-service"><Icon name="graduation-cap" className="mb-4 text-3xl text-must-600" /><span>ACADEMIC SUPPORT</span><h3>Academic Affairs</h3><p>Report missing grades, supplementary examinations, carry-over modules and other academic concerns. Track your report and responses.</p><strong>Submit an academic report ↗</strong></Link>
          <Link href="/feedback" className="hull-service"><Icon name="message" className="mb-4 text-3xl text-must-600" /><span>STUDENT VOICE</span><h3>Feedback &amp; welfare</h3><p>Tell us what matters to you and raise issues affecting student life.</p><strong>Share feedback ↗</strong></Link>
        </div>
      </Section>

      {campaigns.length > 0 && <section className="hull-opportunities"><div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-10 lg:py-20"><div className="mb-8"><p className="hull-kicker">MAKE AN IMPACT</p><h2 className="hull-section-title">Student opportunities</h2></div><div className="grid gap-5 md:grid-cols-2">{campaigns.map((c, i) => { const total = Number(raised[i]._sum.amount ?? 0); return <Link key={c.id} href={`/fundraising/${c.slug}`} className="hull-campaign"><h3>{c.title}{c.isDemo && <DemoTag />}</h3><p>{c.objective}</p><Progress value={total} max={Number(c.target)} /><p><b>{mwk(total)}</b> of {mwk(Number(c.target))}</p></Link>; })}</div></div></section>}

      {openElection && <section className="hull-election"><div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-4 py-12 sm:px-6 md:flex-row md:items-center lg:px-10"><div><p>YOUR CAMPUS. YOUR CHOICE.</p><h2>Student elections are open.</h2><span>Make your voice count. Take part today.</span></div><Link href={`/elections/${openElection.id}`} className="hull-button hull-button-lime">Vote now ↗</Link></div></section>}
    </>
  );
}
