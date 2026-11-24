import Link from "next/link";
import { db } from "@/lib/db";
import { Container, DemoTag, Empty, PageHeader } from "@/components/ui";
import { fmtDate } from "@/lib/utils";

export const metadata = { title: "News & Announcements" };

export default async function News({ searchParams }: { searchParams: Promise<{ cat?: string }> }) {
  const { cat } = await searchParams;
  const valid = ["OFFICIAL", "EMERGENCY", "ACADEMIC", "WELFARE", "ACTIVITY", "ACHIEVEMENT", "MEETING"];
  const items = await db.announcement.findMany({
    where: { publishedAt: { not: null }, ...(cat && valid.includes(cat) ? { category: cat as "OFFICIAL" } : {}) },
    orderBy: [{ isPinned: "desc" }, { publishedAt: "desc" }], take: 50,
  });
  return (
    <>
      <PageHeader title="News & Announcements" sub="Official notices, academic updates, welfare information and council achievements." />
      <Container>
        <div className="mb-6 flex flex-wrap gap-2 text-sm">
          <Link href="/news" className={`badge ${!cat ? "!bg-[#1d1d1f] !text-white" : ""}`}>All</Link>
          {valid.map((c) => <Link key={c} href={`/news?cat=${c}`} className={`badge ${cat === c ? "!bg-[#1d1d1f] !text-white" : ""}`}>{c.toLowerCase()}</Link>)}
        </div>
        <div className="space-y-4">
          {items.length === 0 && <Empty>No announcements.</Empty>}
          {items.map((n) => (
            <Link key={n.id} href={`/news/${n.slug}`} className={`card block hover:shadow-md ${n.category === "EMERGENCY" ? "!border-red-300 !bg-red-50" : ""}`}>
              <div className="flex items-center gap-2"><span className="badge">{n.category.toLowerCase()}</span>{n.isPinned && <span className="text-xs text-gold-600">📌 Pinned</span>}</div>
              <h2 className="mt-2 text-xl font-semibold">{n.title}{n.isDemo && <DemoTag />}</h2>
              <p className="mt-1 line-clamp-2 text-sm text-slate-600">{n.body}</p>
              <p className="mt-2 text-xs text-slate-400">{fmtDate(n.publishedAt!)}</p>
            </Link>
          ))}
        </div>
      </Container>
    </>
  );
}
