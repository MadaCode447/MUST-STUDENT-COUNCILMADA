import Link from "next/link";
import { db } from "@/lib/db";
import { Container, DemoTag, Empty, PageHeader } from "@/components/ui";
import { Icon, type IconName } from "@/components/Icon";
import { fmtDate } from "@/lib/utils";

export const metadata = { title: "News & Announcements" };

const categories = ["OFFICIAL", "EMERGENCY", "ACADEMIC", "WELFARE", "ACTIVITY", "ACHIEVEMENT", "MEETING"] as const;
const categoryStyle: Record<string, { icon: IconName; color: string; surface: string; label: string }> = {
  OFFICIAL: { icon: "bullhorn", color: "text-emerald-600", surface: "bg-emerald-50", label: "Official notice" },
  EMERGENCY: { icon: "triangle-exclamation", color: "text-red-600", surface: "bg-red-50", label: "Emergency alert" },
  ACADEMIC: { icon: "graduation-cap", color: "text-blue-600", surface: "bg-blue-50", label: "Academic update" },
  WELFARE: { icon: "heart", color: "text-rose-600", surface: "bg-rose-50", label: "Student welfare" },
  ACTIVITY: { icon: "calendar", color: "text-violet-600", surface: "bg-violet-50", label: "Activity" },
  ACHIEVEMENT: { icon: "trophy", color: "text-amber-600", surface: "bg-amber-50", label: "Achievement" },
  MEETING: { icon: "users", color: "text-cyan-700", surface: "bg-cyan-50", label: "Meeting" },
};

export default async function News({ searchParams }: { searchParams: Promise<{ cat?: string }> }) {
  const { cat } = await searchParams;
  const activeCategory = cat && categories.includes(cat as typeof categories[number]) ? cat : undefined;
  const items = await db.announcement.findMany({
    where: { publishedAt: { not: null }, ...(activeCategory ? { category: activeCategory as "OFFICIAL" } : {}) },
    orderBy: [{ isPinned: "desc" }, { publishedAt: "desc" }], take: 50,
  });
  return (
    <>
      <PageHeader title="News & Announcements" sub="Official notices, academic updates, welfare information and council achievements." />
      <Container>
        <section className="mx-auto max-w-5xl">
          <div className="mb-6 rounded-2xl border border-amber-100 bg-gradient-to-r from-amber-50 via-white to-emerald-50 p-5 sm:p-7">
            <div className="flex items-center gap-3">
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-600"><Icon name="bullhorn" className="text-2xl" /></span>
              <div><p className="text-xs font-bold uppercase tracking-[.16em] text-emerald-700">Stay informed</p><h2 className="text-xl font-extrabold sm:text-2xl">The latest from MUST</h2></div>
            </div>
            <p className="mt-3 max-w-2xl text-sm text-slate-600">Important updates and announcements from the Student Council, all in one place.</p>
          </div>

          <div className="mb-6 flex flex-wrap gap-2" aria-label="Filter announcements">
            <Link href="/news" className={`rounded-full border px-4 py-2 text-sm font-semibold transition ${!activeCategory ? "border-emerald-700 bg-emerald-700 text-white" : "border-slate-200 bg-white text-slate-600 hover:border-emerald-400 hover:text-emerald-700"}`}>✨ All updates</Link>
            {categories.map((c) => {
              const style = categoryStyle[c];
              return <Link key={c} href={`/news?cat=${c}`} className={`inline-flex items-center gap-2 rounded-full border px-3 py-2 text-xs font-semibold transition sm:text-sm ${activeCategory === c ? "border-emerald-700 bg-emerald-700 text-white" : "border-slate-200 bg-white text-slate-600 hover:border-emerald-400 hover:text-emerald-700"}`}><Icon name={style.icon} />{c.charAt(0) + c.slice(1).toLowerCase()}</Link>;
            })}
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_8px_28px_rgba(15,45,30,.07)]">
            <div className="border-b border-slate-100 px-5 py-4 sm:px-7"><h2 className="text-xl font-bold text-slate-900">📢 Announcements</h2><p className="mt-1 text-sm text-slate-500">{items.length} {items.length === 1 ? "update" : "updates"}{activeCategory ? ` in ${activeCategory.toLowerCase()}` : " published"}</p></div>
            {items.length === 0 ? <div className="p-8"><Empty>No announcements in this category yet.</Empty></div> : (
              <div className="divide-y divide-slate-100">
                {items.map((n) => {
                  const style = categoryStyle[n.category] ?? categoryStyle.OFFICIAL;
                  return (
                    <Link key={n.id} href={`/news/${n.slug}`} className="group flex gap-4 px-5 py-5 transition-colors hover:bg-emerald-50/50 sm:gap-5 sm:px-7">
                      <span className={`mt-1 flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${style.surface} ${style.color} transition-transform group-hover:scale-110 sm:h-14 sm:w-14`}><Icon name={style.icon} className="text-2xl sm:text-3xl" /></span>
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-2">
                          <span className={`text-[10px] font-extrabold uppercase tracking-[.13em] ${style.color}`}>{style.label}</span>
                          {n.isPinned && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">📌 Pinned</span>}
                          {n.isDemo && <DemoTag />}
                        </span>
                        <span className="mt-1 block text-lg font-bold leading-snug text-slate-800 transition-colors group-hover:text-emerald-800 sm:text-xl">{n.title}</span>
                        <span className="mt-1 block line-clamp-2 text-sm leading-relaxed text-slate-500">{n.body}</span>{n.imageUrl && <span className="mt-3 block"><img src={n.imageUrl} alt="" className="max-h-52 w-full rounded-xl object-cover sm:max-w-sm" /></span>}<span className="mt-2 flex flex-wrap gap-3 text-xs font-semibold text-emerald-700">{n.documentUrl && <span>📄 PDF attached</span>}{n.imageUrl && <span>🖼️ Image attached</span>}</span>
                        <span className="mt-2 flex flex-wrap items-center gap-2 text-xs font-medium text-slate-400"><span>🗓️ {fmtDate(n.publishedAt!)}</span><span aria-hidden="true">·</span><span className="text-emerald-700 group-hover:underline">Read announcement <Icon name="chevron-right" className="ml-1 inline text-[10px]" /></span></span>
                      </span>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      </Container>
    </>
  );
}
