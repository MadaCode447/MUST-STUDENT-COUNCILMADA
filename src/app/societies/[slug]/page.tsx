import type { ReactNode } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { embedFor, type Embed, POST_TYPE_LABELS } from "@/lib/societies";
import { Container, Empty } from "@/components/ui";
import { fmtDateTime } from "@/lib/utils";
import type { MediaKind, SocietyPost } from "@prisma/client";

export const metadata = { title: "Society" };

const FILTERS: [string, string][] = [["all", "All media"], ["photos", "Photos"], ["videos", "Videos"]];
const NAV = [["about", "Overview"], ["leadership", "Leadership"], ["events", "Events"], ["activities", "Activities"], ["news", "News"], ["gallery", "Gallery"], ["contact", "Contact"]];

function MediaPlayer({ embed, title }: { embed: Embed; title: string }) {
  return embed.kind === "iframe" ? (
    <iframe src={embed.src} title={title} className="aspect-video w-full rounded-2xl" allow="accelerometer; encrypted-media; picture-in-picture" allowFullScreen loading="lazy" />
  ) : (
    <video src={embed.src} controls preload="metadata" className="aspect-video w-full rounded-2xl bg-black" />
  );
}

function PostCard({ p }: { p: SocietyPost }) {
  const embed = embedFor(p.videoUrl);
  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-xl">
      {p.imageUrls.length > 0 && (
        <div className="grid aspect-[16/7] grid-cols-2 gap-1 overflow-hidden bg-slate-100">
          {p.imageUrls.slice(0, 2).map((url) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={url} src={url} alt="" loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.02]" />
          ))}
        </div>
      )}
      <div className="flex flex-1 flex-col p-5 sm:p-6">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="rounded-full bg-orange-50 px-3 py-1 font-semibold text-orange-700">{POST_TYPE_LABELS[p.type]}</span>
          <span className="text-slate-500">{fmtDateTime(p.eventDate ?? p.publishedAt)}</span>
        </div>
        <h3 className="mt-4 text-lg font-bold leading-snug text-slate-900">{p.title}</h3>
        {p.location && <p className="mt-2 text-sm font-medium text-slate-500">📍 {p.location}</p>}
        {p.body && <p className="mt-3 whitespace-pre-line text-sm leading-7 text-slate-600">{p.body}</p>}
        {p.imageUrls.length > 2 && (
          <div className="mt-3 grid grid-cols-3 gap-2">
            {p.imageUrls.slice(2).map((url) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={url} src={url} alt="" loading="lazy" className="aspect-square w-full rounded-lg object-cover" />
            ))}
          </div>
        )}
        {embed && <div className="mt-4"><MediaPlayer embed={embed} title={p.title} /></div>}
      </div>
    </article>
  );
}

function Section({ id, title, eyebrow, description, children }: { id: string; title: string; eyebrow?: string; description?: string; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-28">
      <div className="mb-7 flex flex-col gap-2">
        {eyebrow && <p className="text-xs font-bold uppercase tracking-[0.18em] text-orange-600">{eyebrow}</p>}
        <h2 className="!text-slate-900 text-2xl font-extrabold tracking-tight sm:text-3xl">{title}</h2>
        {description && <p className="max-w-2xl text-sm leading-6 text-slate-500">{description}</p>}
      </div>
      {children}
    </section>
  );
}

function InitialMark({ name }: { name: string }) {
  return <div className="flex h-24 w-24 flex-none items-center justify-center rounded-3xl border border-white/20 bg-white/10 text-3xl font-black tracking-tight text-white shadow-lg ring-1 ring-white/20 sm:h-32 sm:w-32 sm:text-4xl">{name.split(" ").slice(0, 2).map((w) => w[0]).join("").toUpperCase()}</div>;
}

export default async function SocietyPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ media?: string }> }) {
  const { slug } = await params;
  const { media = "all" } = await searchParams;
  const soc = await db.society.findFirst({
    where: { slug, status: "APPROVED" },
    include: { leaders: { orderBy: { displayOrder: "asc" } } },
  });
  if (!soc) notFound();

  const now = new Date();
  const kindFilter: MediaKind | undefined = media === "photos" ? "PHOTO" : media === "videos" ? "VIDEO" : undefined;
  const [upcoming, activities, past, updates, gallery] = await Promise.all([
    db.societyPost.findMany({ where: { societyId: soc.id, type: "EVENT", eventDate: { gte: now } }, orderBy: { eventDate: "asc" }, take: 6 }),
    db.societyPost.findMany({ where: { societyId: soc.id, type: "ACTIVITY" }, orderBy: { publishedAt: "desc" }, take: 6 }),
    db.societyPost.findMany({ where: { societyId: soc.id, OR: [{ type: "EVENT", eventDate: { lt: now } }, { type: "ACHIEVEMENT" }] }, orderBy: { publishedAt: "desc" }, take: 12 }),
    db.societyPost.findMany({ where: { societyId: soc.id, type: { in: ["ANNOUNCEMENT", "NOTICE", "MEETING"] } }, orderBy: { publishedAt: "desc" }, take: 10 }),
    db.societyMedia.findMany({ where: { societyId: soc.id, ...(kindFilter ? { kind: kindFilter } : {}) }, orderBy: { createdAt: "desc" } }),
  ]);

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="relative isolate overflow-hidden bg-slate-950 text-white">
        <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top_right,_rgba(249,115,22,0.32),_transparent_48%),linear-gradient(125deg,#111827_0%,#172554_55%,#431407_100%)]" />
        <div className="absolute -right-24 -top-28 -z-10 h-80 w-80 rounded-full border border-white/10" />
        <div className="absolute -right-10 -top-14 -z-10 h-52 w-52 rounded-full border border-white/10" />
        <Container className="!py-8 sm:!py-12">
          <Link href="/societies" className="inline-flex items-center gap-2 text-sm font-semibold text-white/70 transition hover:text-white">← <span>All societies</span></Link>
          <div className="mt-8 flex flex-col gap-6 sm:mt-10 sm:flex-row sm:items-center sm:gap-8">
            {soc.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={soc.logoUrl} alt={`${soc.name} logo`} className="h-24 w-24 flex-none rounded-3xl bg-white object-contain p-2 shadow-2xl ring-4 ring-white/10 sm:h-32 sm:w-32" />
            ) : <InitialMark name={soc.name} />}
            <div className="min-w-0">
              <span className="inline-flex rounded-full border border-orange-300/30 bg-orange-400/10 px-3 py-1 text-xs font-bold uppercase tracking-wider text-orange-200">{soc.programme}</span>
              <h1 className="mt-4 max-w-4xl !text-white text-3xl font-black leading-tight tracking-tight sm:text-5xl lg:text-6xl">{soc.name}</h1>
              <p className="mt-3 max-w-2xl text-sm leading-7 text-slate-300 sm:text-base">Discover the people, activities and opportunities bringing this MUST community together.</p>
              <div className="mt-6 flex flex-wrap gap-3">
                <a href="#events" className="rounded-xl bg-orange-500 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-orange-950/30 transition hover:bg-orange-400">Explore events</a>
                <a href="#about" className="rounded-xl border border-white/20 bg-white/5 px-5 py-3 text-sm font-bold text-white transition hover:bg-white/10">About this society</a>
              </div>
            </div>
          </div>
          <div className="mt-10 grid grid-cols-3 gap-3 border-t border-white/10 pt-6 sm:max-w-xl sm:gap-8">
            <div><p className="text-2xl font-black sm:text-3xl">{soc.leaders.length}</p><p className="mt-1 text-xs text-slate-400 sm:text-sm">Leaders listed</p></div>
            <div><p className="text-2xl font-black sm:text-3xl">{upcoming.length}</p><p className="mt-1 text-xs text-slate-400 sm:text-sm">Upcoming events</p></div>
            <div><p className="text-2xl font-black sm:text-3xl">{gallery.length}</p><p className="mt-1 text-xs text-slate-400 sm:text-sm">Media items</p></div>
          </div>
        </Container>
      </div>

      <div className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 shadow-sm backdrop-blur">
        <Container className="!py-0">
          <nav className="-mx-2 flex gap-1 overflow-x-auto px-2 py-3" aria-label="Society sections">
            {NAV.map(([id, label]) => <a key={id} href={`#${id}`} className="whitespace-nowrap rounded-lg px-3 py-2 text-sm font-semibold text-slate-600 transition hover:bg-orange-50 hover:text-orange-700">{label}</a>)}
          </nav>
        </Container>
      </div>

      <Container className="!py-10 sm:!py-14">
        <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_280px] lg:gap-10">
          <div className="min-w-0 space-y-14 sm:space-y-16">
            <Section id="about" eyebrow="Who we are" title="About the society" description="Learn about the society's purpose and the values that guide its work.">
              <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
                <p className="whitespace-pre-line text-base leading-8 text-slate-700">{soc.description || "The society has not added its description yet."}</p>
                {soc.objectives && <div className="mt-8 border-t border-slate-100 pt-6"><h3 className="text-lg font-bold text-slate-900">Our objectives</h3><p className="mt-3 whitespace-pre-line text-sm leading-7 text-slate-600">{soc.objectives}</p></div>}
              </div>
            </Section>

            <Section id="leadership" eyebrow="Meet the team" title="Society leadership" description="The student leaders helping coordinate this society and its activities.">
              {soc.leaders.length === 0 ? <Empty>Leadership details have not been added yet.</Empty> : (
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  {soc.leaders.map((l) => <article key={l.id} className="rounded-2xl border border-slate-200 bg-white p-5 text-center shadow-sm transition hover:-translate-y-1 hover:shadow-lg">
                    {l.photoUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={l.photoUrl} alt={l.name} loading="lazy" className="mx-auto h-24 w-24 rounded-2xl object-cover ring-4 ring-orange-50" />
                    ) : <div className="mx-auto flex h-24 w-24 items-center justify-center rounded-2xl bg-orange-50 text-3xl font-black text-orange-700">{l.name[0]}</div>}
                    <p className="mt-4 font-bold text-slate-900">{l.name}</p><p className="mt-1 text-sm font-semibold text-orange-700">{l.role}</p>
                  </article>)}
                </div>
              )}
            </Section>

            <Section id="events" eyebrow="Get involved" title="Upcoming events" description="Activities and gatherings announced by this society.">
              {upcoming.length === 0 ? <Empty>No upcoming events have been announced.</Empty> : <div className="grid gap-5 md:grid-cols-2">{upcoming.map((p) => <PostCard key={p.id} p={p} />)}</div>}
            </Section>

            <Section id="activities" eyebrow="In action" title="Activities and projects" description="See what members are currently working on.">
              {activities.length === 0 ? <Empty>No ongoing activities right now.</Empty> : <div className="grid gap-5 md:grid-cols-2">{activities.map((p) => <PostCard key={p.id} p={p} />)}</div>}
            </Section>

            <Section id="past" eyebrow="Our journey" title="Past events and achievements" description="Highlights and milestones from the society.">
              {past.length === 0 ? <Empty>No past events or achievements recorded yet.</Empty> : <div className="grid gap-5 md:grid-cols-2">{past.map((p) => <PostCard key={p.id} p={p} />)}</div>}
            </Section>

            <Section id="news" eyebrow="Stay informed" title="News and announcements" description="Important notices, meeting updates and messages from the society.">
              {updates.length === 0 ? <Empty>No updates have been posted yet.</Empty> : <div className="grid gap-5 md:grid-cols-2">{updates.map((p) => <PostCard key={p.id} p={p} />)}</div>}
            </Section>

            <Section id="gallery" eyebrow="In pictures" title="Society gallery" description="Photos and videos documenting the society's community and work.">
              <div className="mb-6 flex flex-wrap gap-2">
                {FILTERS.map(([key, label]) => <Link key={key} href={`/societies/${soc.slug}?media=${key}#gallery`} className={`rounded-full border px-4 py-2 text-sm font-semibold transition ${media === key || (key === "all" && !["photos", "videos"].includes(media)) ? "border-slate-900 bg-slate-900 text-white" : "border-slate-200 bg-white text-slate-600 hover:border-orange-300 hover:text-orange-700"}`}>{label}</Link>)}
              </div>
              {gallery.length === 0 ? <Empty>No photos or videos here yet.</Empty> : <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {gallery.map((m) => {
                  const embed = embedFor(m.url);
                  return <figure key={m.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                    {m.kind === "PHOTO" ? <a href={m.url} target="_blank" rel="noopener noreferrer" className="block overflow-hidden">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={m.url} alt={m.caption ?? `${soc.name} photo`} loading="lazy" className="aspect-[4/3] w-full object-cover transition duration-500 hover:scale-105" />
                    </a> : embed ? <MediaPlayer embed={embed} title={m.caption ?? `${soc.name} video`} /> : null}
                    {m.caption && <figcaption className="px-4 py-3 text-sm font-medium text-slate-600">{m.caption}</figcaption>}
                  </figure>;
                })}
              </div>}
            </Section>
          </div>

          <aside className="space-y-5 lg:sticky lg:top-20 lg:self-start">
            <div className="rounded-3xl bg-slate-900 p-6 text-white shadow-lg">
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-orange-300">Connect</p>
              <h2 className="mt-3 !text-white text-xl font-extrabold">Get in touch</h2>
              <p className="mt-2 text-sm leading-6 text-slate-300">Reach out to the society for questions, collaboration or participation.</p>
              <a href="#contact" className="mt-5 inline-flex rounded-xl bg-orange-500 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-orange-400">Contact details ↓</a>
            </div>
            <div id="contact" className="scroll-mt-28 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-orange-600">Society contacts</p>
              <h2 className="mt-2 !text-slate-900 text-xl font-extrabold">Contact information</h2>
              <div className="mt-5 space-y-5 text-sm">
                <div><p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Contact person</p><p className="mt-1 font-semibold text-slate-800">{soc.contactName ?? "Not provided"}</p></div>
                <div><p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Email</p>{soc.contactEmail ? <a className="mt-1 block break-all font-semibold text-orange-700 hover:underline" href={`mailto:${soc.contactEmail}`}>{soc.contactEmail}</a> : <p className="mt-1 text-slate-600">Not provided</p>}</div>
                <div><p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Phone</p>{soc.contactPhone ? <a className="mt-1 block font-semibold text-orange-700 hover:underline" href={`tel:${soc.contactPhone}`}>{soc.contactPhone}</a> : <p className="mt-1 text-slate-600">Not provided</p>}</div>
              </div>
            </div>
            <Link href="/societies" className="block rounded-2xl border border-slate-200 bg-white px-5 py-4 text-sm font-bold text-slate-700 transition hover:border-orange-300 hover:text-orange-700">← Browse all societies</Link>
          </aside>
        </div>
      </Container>
    </div>
  );
}
