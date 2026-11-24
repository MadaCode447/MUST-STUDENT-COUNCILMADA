import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { db } from "@/lib/db";
import { getUser } from "@/lib/auth";
import { cancelRsvpAction, rsvpAction } from "@/actions/events";
import { Container, DemoTag, Flash } from "@/components/ui";
import { fmtDateTime } from "@/lib/utils";

type P = { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; error?: string }> };

export async function generateMetadata({ params }: Pick<P, "params">): Promise<Metadata> {
  const e = await db.event.findUnique({ where: { id: (await params).id } });
  return e ? { title: e.title, description: e.description.slice(0, 160) } : {};
}

export default async function EventPage({ params, searchParams }: P) {
  const { id } = await params;
  const q = await searchParams;
  const e = await db.event.findUnique({ where: { id }, include: { photos: true } });
  if (!e || e.status === "DRAFT") notFound();
  const user = await getUser();
  const [confirmed, mine] = await Promise.all([
    db.eventRsvp.count({ where: { eventId: id, status: "CONFIRMED" } }),
    user ? db.eventRsvp.findUnique({ where: { eventId_userId: { eventId: id, userId: user.id } } }) : null,
  ]);
  const over = e.endsAt < new Date();
  const full = e.capacity != null && confirmed >= e.capacity;
  const active = mine && mine.status !== "CANCELLED";

  return (
    <Container className="max-w-4xl">
      <Flash {...q} />
      {e.status === "CANCELLED" && <div className="mb-4 rounded-lg bg-red-50 p-4 text-red-800"><b>This event was cancelled.</b> {e.cancelReason}</div>}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {e.posterUrl && <img src={e.posterUrl} alt={`Poster for ${e.title}`} className="mb-6 max-h-96 w-full rounded-xl object-cover" />}
      <h1 className="text-3xl font-bold">{e.title}{e.isDemo && <DemoTag />}</h1>
      <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
        <div className="card"><dt className="text-slate-500">When</dt><dd className="font-medium">{fmtDateTime(e.startsAt)} – {fmtDateTime(e.endsAt)}</dd></div>
        <div className="card"><dt className="text-slate-500">Venue</dt><dd className="font-medium">{e.venue}</dd></div>
        <div className="card"><dt className="text-slate-500">Organiser</dt><dd className="font-medium">{e.organizer}</dd></div>
        <div className="card"><dt className="text-slate-500">Capacity</dt><dd className="font-medium">{e.capacity ? `${confirmed} / ${e.capacity} registered` : `${confirmed} registered (no limit)`}</dd></div>
      </dl>
      <div className="card mt-4 whitespace-pre-line">{e.description}</div>

      {e.status === "PUBLISHED" && !over && (
        <div className="card mt-4">
          {!user ? <p>Please <Link href="/login" className="text-must-600 underline">log in</Link> to RSVP.</p>
            : active ? (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p>{mine.status === "CONFIRMED" ? "✅ You're registered." : "⏳ You're on the waitlist."} Code: <b className="font-mono">{mine.confirmationCode}</b></p>
                <form action={cancelRsvpAction}><input type="hidden" name="eventId" value={id} /><button className="btn btn-ghost">Cancel registration</button></form>
              </div>
            ) : (
              <form action={rsvpAction} className="flex items-center gap-3"><input type="hidden" name="eventId" value={id} />
                <button className="btn">{full ? "Join waitlist" : "RSVP"}</button>{full && <span className="text-sm text-slate-500">Event is full.</span>}</form>
            )}
        </div>
      )}

      {e.photos.length > 0 && (
        <section className="mt-8"><h2 className="text-2xl font-bold">Gallery</h2>
          <div className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {e.photos.map((p) => <figure key={p.id}><img src={p.url} alt={p.caption ?? "Event photo"} className="aspect-video w-full rounded-lg object-cover" loading="lazy" />{p.caption && <figcaption className="mt-1 text-xs text-slate-500">{p.caption}</figcaption>}</figure>)}
          </div>
        </section>
      )}
    </Container>
  );
}
