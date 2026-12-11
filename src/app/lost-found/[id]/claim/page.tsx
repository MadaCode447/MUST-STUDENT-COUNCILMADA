import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { submitLostFoundClaimAction } from "@/actions/lost-found";
import { getUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { Container, Field, Flash, PageHeader, TextArea } from "@/components/ui";

export const metadata = { title: "Claim an Item" };
export default async function ClaimItem({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; error?: string }> }) {
  const user = await getUser();
  if (!user) redirect("/login");
  const { id } = await params, sp = await searchParams;
  const item = await db.lostFoundReport.findUnique({ where: { id }, select: { id: true, title: true, type: true, category: true, location: true, status: true, reporterId: true } });
  if (!item || item.type !== "FOUND" || item.status !== "FOUND" || item.reporterId === user.id) notFound();
  return <>
    <PageHeader title="Claim this item" sub="Help the finder verify that the item belongs to you. Your information is shared privately, not on the public listing." />
    <Container className="max-w-2xl"><Flash ok={sp.ok} error={sp.error} />
      <form action={submitLostFoundClaimAction} className="card space-y-4">
        <input type="hidden" name="reportId" value={item.id} />
        <div className="rounded-2xl bg-must-50 p-4"><p className="text-xs text-slate-500">Found item</p><h2 className="text-lg font-semibold">{item.title}</h2><p className="text-sm text-slate-600">{item.category.replace(/_/g," ")} · {item.location}</p></div>
        <Field label="Your full name" name="name" required defaultValue={user.name} />
        <Field label="Student ID / registration number (optional)" name="studentId" defaultValue={user.regNumber} />
        <Field label="Your phone number or email" name="contact" required defaultValue={user.phone || user.email} />
        <TextArea label="Describe the item and provide proof of ownership" name="proof" rows={5} required />
        <p className="text-xs text-slate-500">Do not include passwords, PINs or other secret information. Describe unique features that are not visible in the public listing.</p>
        <div className="flex gap-2"><button className="btn">Send private claim</button><Link href="/lost-found" className="btn btn-ghost">Cancel</Link></div>
      </form>
    </Container>
  </>;
}
