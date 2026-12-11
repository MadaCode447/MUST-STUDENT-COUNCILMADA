import Link from "next/link";
import { db } from "@/lib/db";
import { Container, Empty, Flash, PageHeader } from "@/components/ui";
import { fmtDate } from "@/lib/utils";

const categories = ["PHONE","LAPTOP","WALLET","ID_CARD","STUDENT_ID","BOOKS","KEYS","BAGS","CLOTHING","ELECTRONICS","OTHER"];
const label = (value: string) => value.replace(/_/g, " ").toLowerCase().replace(/^\w/, c => c.toUpperCase());

export const metadata = { title: "MUST Lost & Found" };

export default async function LostFoundPage({ searchParams }: { searchParams: Promise<{ q?: string; type?: string; category?: string; location?: string; ok?: string; error?: string }> }) {
  const sp = await searchParams;
  const q = (sp.q ?? "").trim(), type = sp.type ?? "ALL", category = sp.category ?? "", location = (sp.location ?? "").trim();
  const items = await db.lostFoundReport.findMany({
    where: {
      status: { in: ["LOST", "FOUND", "CLAIMED"] },
      ...(type === "LOST" || type === "FOUND" ? { type } : {}),
      ...(categories.includes(category) ? { category: category as never } : {}),
      ...(q ? { OR: [{ title: { contains: q, mode: "insensitive" } }, { description: { contains: q, mode: "insensitive" } }] } : {}),
      ...(location ? { location: { contains: location, mode: "insensitive" } } : {}),
    },
    orderBy: { createdAt: "desc" }, take: 100,
    select: { id: true, type: true, title: true, category: true, description: true, photoUrl: true, location: true, itemDate: true, status: true, createdAt: true, collectionStatus: true },
  });
  return <>
    <PageHeader title="MUST Lost & Found" sub="A campus community service connecting students who have lost belongings with those who have found them.">
      <div className="mt-8 flex flex-wrap gap-3">
        <Link href="/lost-found/report?type=LOST" className="btn">＋ Report Lost Item</Link>
        <Link href="/lost-found/report?type=FOUND" className="btn btn-ghost">＋ Report Found Item</Link>
        <Link href="/lost-found/my-reports" className="btn btn-ghost">My reports & claims</Link>
      </div>
    </PageHeader>
    <Container>
      <Flash ok={sp.ok} error={sp.error} />
      <div className="mb-6 grid gap-3 rounded-3xl border border-black/5 bg-white p-4 shadow-sm md:grid-cols-4">
        <form method="get" className="contents">
          <div><label className="label" htmlFor="q">Search items</label><input id="q" name="q" defaultValue={q} className="input" placeholder="e.g. black backpack" /></div>
          <div><label className="label" htmlFor="type">Listing type</label><select id="type" name="type" defaultValue={type} className="input"><option value="ALL">All items</option><option value="LOST">Lost items</option><option value="FOUND">Found items</option></select></div>
          <div><label className="label" htmlFor="category">Category</label><select id="category" name="category" defaultValue={category} className="input"><option value="">All categories</option>{categories.map(c => <option key={c} value={c}>{label(c)}</option>)}</select></div>
          <div><label className="label" htmlFor="location">Location</label><input id="location" name="location" defaultValue={location} className="input" placeholder="e.g. library" /></div>
          <div className="flex gap-2 md:col-span-4"><button className="btn">Search</button><Link href="/lost-found" className="btn btn-ghost">Clear filters</Link></div>
        </form>
      </div>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2"><h2 className="text-xl font-semibold">Active listings</h2><p className="text-sm text-slate-500">{items.length} item(s) · newest first</p></div>
      {items.length === 0 ? <Empty>No active items match your search. Try changing your filters or submit a report.</Empty> :
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {items.map(item => <article key={item.id} className="card overflow-hidden !p-0 transition duration-300 hover:-translate-y-1 hover:shadow-lift">
            {item.photoUrl ? <img src={item.photoUrl} alt={item.title} className="h-48 w-full object-cover" /> : <div className="grid h-40 place-items-center bg-must-50 text-4xl">🔎</div>}
            <div className="space-y-3 p-5">
              <div className="flex flex-wrap items-center justify-between gap-2"><span className={`badge ${item.type === "LOST" ? "badge-accent" : "badge"}`}>{item.type === "LOST" ? "Lost item" : "Found item"}</span><span className="badge">{item.status === "CLAIMED" ? "Claim under verification" : item.status === "LOST" ? "Still missing" : "Awaiting owner"}</span></div>
              <div><h3 className="text-lg font-semibold">{item.title}</h3><p className="mt-1 text-xs text-slate-500">{label(item.category)}</p></div>
              <p className="line-clamp-3 text-sm leading-relaxed text-slate-600">{item.description}</p>
              <div className="space-y-1 text-xs text-slate-500"><p>📍 {item.location}</p><p>Item date: {fmtDate(item.itemDate)}</p><p>Reported: {fmtDate(item.createdAt)}</p>{item.collectionStatus && <p>Collection: {label(item.collectionStatus)}</p>}</div>
              {item.type === "FOUND" && item.status === "FOUND" && <Link href={`/lost-found/${item.id}/claim`} className="btn btn-sm w-full">I Believe This Is My Item</Link>}
            </div>
          </article>)}
        </div>}
      <p className="mt-8 text-xs leading-relaxed text-slate-500">For your safety, personal phone numbers, email addresses and student IDs are never displayed on public listings. Claims are sent privately to the report owner and authorised Council staff.</p>
    </Container>
  </>;
}
