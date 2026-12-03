import type { ReactNode } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { embedFor, type Embed, POST_TYPE_LABELS } from "@/lib/societies";
import { Container, Empty } from "@/components/ui";
import { fmtDateTime } from "@/lib/utils";
import type { MediaKind, SocietyPost } from "@prisma/client";

export const metadata = { title: "Society" };

const FILTERS: [string, string][] = [["all", "All"], ["photos", "Photos"], ["videos", "Videos"]];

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
    <article className="card transition duration-300 hover:shadow-lift">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="badge">{POST_TYPE_LABELS[p.type]}</span>
        <span className="text-slate-500">{fmtDateTime(p.eventDate ?? p.publishedAt)}</span>
        {p.location && <span className="text-slate-500">· {p.location}</span>}
      </div>
      <h3 className="mt-3 text-lg font-semibold">{p.title}</h3>
      {p.body && <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-600">{p.body}</p>}
      {p.imageUrls.length > 0 && (
        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
          {p.imageUrls.map((url) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={url} src={url} alt="" loading="lazy" className="aspect-square w-full rounded-xl object-cover" />
          ))}
        </div>
      )}
      {embed && <div className="mt-4"><MediaPlayer embed={embed} title={p.title} /></div>}
    </article>
  );
}

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-28">
      <h2 className="mb-5 text-2xl font-semibold tracking-tight">{title}</h2>
      {children}
    </section>
  );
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
    db.societyPost.findMany({
      where: { societyId: soc.id, OR: [{ type: "EVENT", eventDate: { lt: now } }, { type: "ACHIEVEMENT" }] },
      orderBy: { publishedAt: "desc" }, take: 12,
    }),
    db.societyPost.findMany({ where: { societyId: soc.id, type: { in: ["ANNOUNCEMENT", "NOTICE", "MEETING"] } }, orderBy: { publishedAt: "desc" }, take: 10 }),
    db.societyMedia.findMany({ where: { societyId: soc.id, ...(kindFilter ? { kind: kindFilter } : {}) }, orderBy: { createdAt: "desc" } }),
  ]);

  return (
    <>
      <div className="hero-glow border-b border-black/5">
        <Container className="!py-12 sm:!py-16">
          <Link href="/societies" className="text-sm text-slate-500 hover:text-must-600">← All societies</Link>
          <div className="mt-6 flex flex-col gap-6 sm:flex-row sm:items-center">
            {soc.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={soc.logoUrl} alt={`${soc.name} logo`} className="h-28 w-28 flex-none rounded-3xl bg-white object-contain p-2 shadow-soft" />
            ) : (
              <div className="flex h-28 w-28 flex-none items-center justify-center rounded-3xl bg-[#1d1d1f] text-3xl font-semibold text-white">
                {soc.name.split(" ").slice(0, 2).map((w) => w[0]).join("").toUpperCase()}
              </div>
            )}
            <div>
              <span className="badge">{soc.programme}</span>
              <h1 className="mt-3 text-4xl font-semibold leading-tight tracking-tight sm:text-5xl">{soc.name}</h1>
            </div>
          </div>
          <nav className="mt-8 flex flex-wrap gap-2 text-sm" aria-label="Society sections">
            {[["about", "About"], ["leadership", "Leadership"], ["events", "Events"], ["activities", "Activities"], ["news", "Updates"], ["gallery", "Media"], ["contact", "Contact"]].map(([id, label]) => (
              <a key={id} href={`#${id}`} className="badge hover:bg-must-50">{label}</a>
            ))}
          </nav>
        </Container>
      </div>

      <Container className="space-y-20">
        <Section id="about" title="About the society">
          <div className="card">
            <p className="whitespace-pre-line leading-relaxed text-slate-700">{soc.description || "No description yet."}</p>
            {soc.objectives && (
              <>
                <h3 className="mt-6 text-lg font-semibold">Objectives</h3>
                <p className="mt-2 whitespace-pre-line leading-relaxed text-slate-700">{soc.objectives}</p>
              </>
            )}
          </div>
        </Section>

        <Section id="leadership" title="Current leadership">
          {soc.leaders.length === 0 ? <Empty>Leadership details have not been added yet.</Empty> : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {soc.leaders.map((l) => (
                <div key={l.id} className="card text-center">
                  {l.photoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={l.photoUrl} alt={l.name} loading="lazy" className="mx-auto h-24 w-24 rounded-full object-cover" />
                  ) : (
                    <div className="mx-auto flex h-24 w-24 items-center justify-center rounded-full bg-must-50 text-2xl font-semibold text-must-600">{l.name[0]}</div>
                  )}
                  <p className="mt-4 font-semibold">{l.name}</p>
                  <p className="text-sm text-must-600">{l.role}</p>
                </div>
              ))}
            </div>
          )}
        </Section>

        <Section id="events" title="Upcoming events">
          {upcoming.length === 0 ? <Empty>No upcoming events have been announced.</Empty> : (
            <div className="grid gap-6 md:grid-cols-2">{upcoming.map((p) => <PostCard key={p.id} p={p} />)}</div>
          )}
        </Section>

        <Section id="activities" title="Ongoing activities">
          {activities.length === 0 ? <Empty>No ongoing activities right now.</Empty> : (
            <div className="grid gap-6 md:grid-cols-2">{activities.map((p) => <PostCard key={p.id} p={p} />)}</div>
          )}
        </Section>

        <Section id="past" title="Past events and achievements">
          {past.length === 0 ? <Empty>No past events or achievements recorded yet.</Empty> : (
            <div className="grid gap-6 md:grid-cols-2">{past.map((p) => <PostCard key={p.id} p={p} />)}</div>
          )}
        </Section>

        <Section id="news" title="Updates and notices">
          {updates.length === 0 ? <Empty>No updates have been posted yet.</Empty> : (
            <div className="grid gap-6 md:grid-cols-2">{updates.map((p) => <PostCard key={p.id} p={p} />)}</div>
          )}
        </Section>

        <Section id="gallery" title="Photos and videos">
          <div className="mb-6 flex flex-wrap gap-2 text-sm">
            {FILTERS.map(([key, label]) => (
              <Link key={key} href={`/societies/${soc.slug}?media=${key}#gallery`} className={`badge ${media === key || (key === "all" && !["photos", "videos"].includes(media)) ? "!bg-[#1d1d1f] !text-white" : ""}`}>{label}</Link>
            ))}
          </div>
          {gallery.length === 0 ? <Empty>No photos or videos here yet.</Empty> : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {gallery.map((m) => {
                const embed = embedFor(m.url);
                return (
                  <figure key={m.id} className="overflow-hidden rounded-2xl">
                    {m.kind === "PHOTO" ? (
                      <a href={m.url} target="_blank" rel="noopener noreferrer">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={m.url} alt={m.caption ?? `${soc.name} photo`} loading="lazy" className="aspect-square w-full object-cover transition duration-500 hover:scale-105" />
                      </a>
                    ) : embed ? (
                      <MediaPlayer embed={embed} title={m.caption ?? `${soc.name} video`} />
                    ) : null}
                    {m.caption && <figcaption className="px-1 pt-2 text-sm text-slate-600">{m.caption}</figcaption>}
                  </figure>
                );
              })}
            </div>
          )}
        </Section>

        <Section id="contact" title="Contact">
          <div className="card grid gap-3 text-sm sm:grid-cols-3">
            <div><p className="text-xs uppercase tracking-wide text-slate-400">Contact person</p><p className="mt-1">{soc.contactName ?? "—"}</p></div>
            <div><p className="text-xs uppercase tracking-wide text-slate-400">Email</p>{soc.contactEmail ? <a className="mt-1 block text-must-600 hover:underline" href={`mailto:${soc.contactEmail}`}>{soc.contactEmail}</a> : <p className="mt-1">—</p>}</div>
            <div><p className="text-xs uppercase tracking-wide text-slate-400">Phone</p>{soc.contactPhone ? <a className="mt-1 block text-must-600 hover:underline" href={`tel:${soc.contactPhone}`}>{soc.contactPhone}</a> : <p className="mt-1">—</p>}</div>
          </div>
        </Section>
      </Container>
    </>
  );
}
