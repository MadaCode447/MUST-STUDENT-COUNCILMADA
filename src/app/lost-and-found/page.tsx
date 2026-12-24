import Link from "next/link";
import { Icon } from "@/components/Icon";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { getUser } from "@/lib/auth";
import { Container, Empty, Flash, PageHeader } from "@/components/ui";
import { ItemCard } from "@/components/lostfound";
import { CATEGORIES } from "@/lib/lostfound";

export const metadata = { title: "Lost & Found" };

const PAGE_SIZE = 12;
type SP = { type?: string; q?: string; category?: string; location?: string; sort?: string; returned?: string; page?: string; ok?: string; error?: string };

export default async function LostAndFound({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const type = sp.type === "lost" || sp.type === "found" ? sp.type : "all";
  const q = (sp.q ?? "").trim().slice(0, 80);
  const category = (CATEGORIES as readonly string[]).includes(sp.category ?? "") ? (sp.category as string) : "";
  const location = (sp.location ?? "").trim().slice(0, 120);
  const sort = sp.sort === "oldest" ? "oldest" : "newest";
  const showReturned = sp.returned === "1";
  const page = Math.max(1, Math.floor(Number(sp.page)) || 1);
  const user = await getUser();

  const where: Prisma.LostFoundItemWhereInput = {
    moderation: "APPROVED",
    ...(type === "lost" ? { kind: "LOST" } : type === "found" ? { kind: "FOUND" } : {}),
    ...(showReturned ? {} : { status: { not: "RETURNED" } }),
    ...(q ? { title: { contains: q, mode: "insensitive" } } : {}),
    ...(category ? { category } : {}),
    ...(location ? { location } : {}),
  };

  const [items, total, locations, stillMissing, awaiting, returned] = await Promise.all([
    db.lostFoundItem.findMany({
      where, orderBy: { createdAt: sort === "oldest" ? "asc" : "desc" }, skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE,
      select: { id: true, kind: true, status: true, title: true, category: true, description: true, imageUrl: true, location: true, eventDate: true, reporterName: true },
    }),
    db.lostFoundItem.count({ where }),
    db.lostFoundItem.findMany({ where: { moderation: "APPROVED" }, distinct: ["location"], select: { location: true }, orderBy: { location: "asc" }, take: 100 }),
    db.lostFoundItem.count({ where: { moderation: "APPROVED", status: "LOST" } }),
    db.lostFoundItem.count({ where: { moderation: "APPROVED", status: { in: ["FOUND", "CLAIMED"] } } }),
    db.lostFoundItem.count({ where: { moderation: "APPROVED", status: "RETURNED" } }),
  ]);

  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const href = (over: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    const cur: Record<string, string | undefined> = {
      type: type === "all" ? undefined : type, q: q || undefined, category: category || undefined,
      location: location || undefined, sort: sort === "newest" ? undefined : sort, returned: showReturned ? "1" : undefined, ...over,
    };
    for (const [k, v] of Object.entries(cur)) if (v) p.set(k, v);
    const qs = p.toString();
    return `/lost-and-found${qs ? `?${qs}` : ""}`;
  };
  const filtered = !!(q || category || location || showReturned || sort !== "newest");

  const tabs: [string, string, string | undefined][] = [["all", "All items", undefined], ["lost", "Lost items", "lost"], ["found", "Found items", "found"]];

  return (
    <>
      <PageHeader title="MUST Lost & Found" sub="Lost something on campus, or picked up something that isn't yours? Report it here and help it get back to its owner.">
        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          <Link href="/lost-and-found/report/lost" className="card flex items-start gap-4 !p-5 hover:!border-red-300">
            <span className="grid h-12 w-12 flex-none place-items-center rounded-2xl bg-red-50 text-xl text-red-700" aria-hidden="true"><Icon name="search" /></span>
            <span>
              <span className="block text-lg font-semibold text-red-800">Report Lost Item</span>
              <span className="mt-1 block text-sm leading-relaxed text-slate-600">I lost something and want to get it back.</span>
            </span>
          </Link>
          <Link href="/lost-and-found/report/found" className="card flex items-start gap-4 !p-5 hover:!border-must-500">
            <span className="grid h-12 w-12 flex-none place-items-center rounded-2xl bg-must-50 text-xl text-must-700" aria-hidden="true"><Icon name="hand-holding-heart" /></span>
            <span>
              <span className="block text-lg font-semibold text-must-700">Report Found Item</span>
              <span className="mt-1 block text-sm leading-relaxed text-slate-600">I found or collected something that belongs to someone else.</span>
            </span>
          </Link>
        </div>
        <p className="mt-6 text-sm text-slate-600">
          <strong>{stillMissing}</strong> still missing, <strong>{awaiting}</strong> waiting for their owners, <strong>{returned}</strong> reunited so far.
          {user && <> <Link href="/lost-and-found/mine" className="font-medium text-must-600 hover:underline">See my reports</Link>.</>}
        </p>
      </PageHeader>

      <Container>
        <Flash ok={sp.ok} error={sp.error} />

        <nav aria-label="Item type" className="mb-5 flex flex-wrap gap-2">
          {tabs.map(([key, label, val]) => (
            <Link key={key} href={href({ type: val })} aria-current={type === key ? "page" : undefined}
              className={`rounded-full px-4 py-2 text-sm font-semibold transition ${type === key ? "bg-must-600 text-white" : "bg-white text-must-700 ring-1 ring-black/10 hover:bg-must-50"}`}>
              {label}
            </Link>
          ))}
        </nav>

        <form method="get" className="card mb-8 grid gap-3 md:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr_auto] lg:items-end">
          {type !== "all" && <input type="hidden" name="type" value={type} />}
          <div>
            <label htmlFor="q" className="label">Search by item name</label>
            <input id="q" name="q" defaultValue={q} maxLength={80} placeholder="e.g. black wallet" className="input" />
          </div>
          <div>
            <label htmlFor="category" className="label">Category</label>
            <select id="category" name="category" defaultValue={category} className="input">
              <option value="">All categories</option>
              {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="location" className="label">Location</label>
            <select id="location" name="location" defaultValue={location} className="input">
              <option value="">All locations</option>
              {locations.map((l) => <option key={l.location} value={l.location}>{l.location}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="sort" className="label">Sort</label>
            <select id="sort" name="sort" defaultValue={sort} className="input">
              <option value="newest">Most recently reported</option>
              <option value="oldest">Oldest first</option>
            </select>
          </div>
          <div className="flex flex-wrap items-center gap-3 md:col-span-2 lg:col-span-1">
            <button className="btn">Search</button>
            {filtered && <Link href={href({ q: undefined, category: undefined, location: undefined, sort: undefined, returned: undefined })} className="btn btn-ghost">Clear</Link>}
          </div>
          <label className="flex items-center gap-2.5 text-sm text-slate-600 md:col-span-2 lg:col-span-5">
            <input type="checkbox" name="returned" value="1" defaultChecked={showReturned} className="h-4 w-4 accent-[#009639]" />
            Include items already returned to their owners
          </label>
        </form>

        {items.length === 0 ? (
          <Empty>
            {filtered || type !== "all"
              ? "Nothing matches your search. Try fewer filters, or report the item yourself."
              : "No active reports right now. If you lost or found something, be the first to report it."}
          </Empty>
        ) : (
          <>
            <p className="mb-4 text-sm text-slate-500" aria-live="polite">{total} {total === 1 ? "item" : "items"}</p>
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {items.map((item) => <ItemCard key={item.id} item={item} />)}
            </div>
            {pages > 1 && (
              <nav aria-label="Pages" className="mt-10 flex items-center justify-center gap-3 text-sm">
                {page > 1 ? <Link href={href({ page: String(page - 1) })} className="btn btn-ghost btn-sm">Previous</Link> : <span />}
                <span className="text-slate-500">Page {page} of {pages}</span>
                {page < pages ? <Link href={href({ page: String(page + 1) })} className="btn btn-ghost btn-sm">Next</Link> : <span />}
              </nav>
            )}
          </>
        )}
      </Container>
    </>
  );
}
