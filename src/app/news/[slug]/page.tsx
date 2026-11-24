import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { db } from "@/lib/db";
import { Container } from "@/components/ui";
import { fmtDate } from "@/lib/utils";

type P = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const a = await db.announcement.findUnique({ where: { slug: (await params).slug } });
  return a?.publishedAt ? { title: a.title, description: a.body.slice(0, 160) } : {};
}

export default async function Article({ params }: P) {
  const a = await db.announcement.findUnique({ where: { slug: (await params).slug } });
  if (!a?.publishedAt) notFound();
  return (
    <Container className="max-w-3xl">
      <span className="badge">{a.category.toLowerCase()}</span>
      <h1 className="mt-2 text-3xl font-bold">{a.title}</h1>
      <p className="mt-1 text-sm text-slate-500">{fmtDate(a.publishedAt)}</p>
      {/* React escapes text; whitespace-pre-line keeps paragraphs. Never use dangerouslySetInnerHTML here. */}
      <div className="card mt-6 whitespace-pre-line leading-relaxed">{a.body}</div>
    </Container>
  );
}
