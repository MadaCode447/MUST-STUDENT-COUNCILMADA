import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { importRegistryAction } from "@/actions/admin";
import Link from "next/link";
import { Flash, TextArea } from "@/components/ui";

export default async function Registry({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const q = await searchParams;
  await requirePermission("registry.manage");
  const count = await db.studentRegistry.count();
  return (
    <>
      <h1 className="text-2xl font-bold">Student registry</h1>
      <Flash {...q} />
      <p className="mt-2 text-sm text-slate-600">{count} students on the official list. This list, obtained from the Registrar, decides who is eligible to vote.
        Import it at the start of each semester or election. Existing unverified accounts are matched automatically.</p>
      <Link href="/admin/registry/email-verification" className="btn btn-ghost mt-4 inline-flex">Open student email verification centre →</Link>
      <form action={importRegistryAction} className="card mt-4 space-y-3">
        <TextArea label="Paste CSV rows: regNumber,fullName,faculty,programme" name="csv" rows={10} required />
        <button className="btn">Import</button>
      </form>
    </>
  );
}