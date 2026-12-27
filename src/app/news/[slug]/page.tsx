import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { db } from "@/lib/db";
import { Container } from "@/components/ui";
import { Icon, type IconName } from "@/components/Icon";
import { fmtDate } from "@/lib/utils";

type P = { params: Promise<{ slug: string }> };

const categoryStyle: Record<string, { icon: IconName; color: string; surface: string; label: string }> = {
  OFFICIAL: { icon: "bullhorn", color: "text-emerald-700", surface: "bg-emerald-100", label: "Official notice" },
  EMERGENCY: { icon: "triangle-exclamation", color: "text-red-700", surface: "bg-red-100", label: "Emergency alert" },
  ACADEMIC: { icon: "graduation-cap", color: "text-blue-700", surface: "bg-blue-100", label: "Academic update" },
  WELFARE: { icon: "heart", color: "text-rose-700", surface: "bg-rose-100", label: "Student welfare" },
  ACTIVITY: { icon: "calendar", color: "text-violet-700", surface: "bg-violet-100", label: "Activity" },
  ACHIEVEMENT: { icon: "trophy", color: "text-amber-700", surface: "bg-amber-100", label: "Achievement" },
  MEETING: { icon: "users", color: "text-cyan-800", surface: "bg-cyan-100", label: "Meeting" },
};

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const a = await db.announcement.findUnique({ where: { slug: (await params).slug } });
  return a?.publishedAt ? { title: a.title, description: a.body.slice(0, 160) } : {};
}

export default async function Article({ params }: P) {
  const a = await db.announcement.findUnique({ where: { slug: (await params).slug } });
  if (!a?.publishedAt) notFound();
  const style = categoryStyle[a.category] ?? categoryStyle.OFFICIAL;
  return (
    <Container className="max-w-3xl py-8">
      <Link href="/news" className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-emerald-700 hover:text-emerald-900"><Icon name="chevron-right" className="rotate-180" />Back to announcements</Link>
      <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_10px_35px_rgba(15,45,30,.08)]">
        <div className={`flex items-center gap-4 border-b border-slate-100 px-5 py-6 sm:px-8 ${style.surface}`}>
          <span className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-white/80 ${style.color}`}><Icon name={style.icon} className="text-3xl" /></span>
          <div><p className={`text-xs font-extrabold uppercase tracking-[.14em] ${style.color}`}>{style.label}</p><p className="mt-1 text-sm text-slate-600">🗓️ {fmtDate(a.publishedAt)}</p></div>
        </div>
        <div className="p-5 sm:p-8">
          <h1 className="text-2xl font-extrabold leading-tight text-slate-900 sm:text-3xl">{a.title}</h1>
          {/* React escapes text; whitespace-pre-line keeps paragraphs. Never use dangerouslySetInnerHTML here. */}
          {a.imageUrl && <img src={a.imageUrl} alt="" className="mt-6 max-h-[560px] w-full rounded-xl object-contain bg-slate-50" />}
          <div className="mt-6 whitespace-pre-line text-[15px] leading-8 text-slate-700">{a.body}</div>
          {a.documentUrl && <a href={a.documentUrl} target="_blank" rel="noreferrer" className="mt-6 inline-flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 font-semibold text-emerald-800 hover:bg-emerald-100">📄 Open attached PDF <span aria-hidden="true">↗</span></a>}
        </div>
      </article>
    </Container>
  );
}
