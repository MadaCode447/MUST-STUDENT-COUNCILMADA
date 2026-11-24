import { db } from "@/lib/db";
import { Container, Flash } from "@/components/ui";
import { fmtDate } from "@/lib/utils";

export const metadata = { title: "Track a submission" };

export default async function Track({ searchParams }: { searchParams: Promise<{ ref?: string; ok?: string }> }) {
  const q = await searchParams;
  const ref = q.ref?.trim().toUpperCase();
  // Only status and the public response are exposed; never the content or any identity.
  const f = ref ? await db.feedback.findUnique({ where: { referenceNo: ref }, select: { referenceNo: true, status: true, type: true, createdAt: true, publicResponse: true } }) : null;
  return (
    <Container className="max-w-md">
      <h1 className="text-3xl font-bold">Track a submission</h1>
      <Flash ok={q.ok} />
      <form className="card mt-4 flex gap-2"><input name="ref" defaultValue={ref} placeholder="MUST-XXXXXXXXXX" className="input" required /><button className="btn">Check</button></form>
      {ref && !f && <p className="mt-4 text-sm text-red-700">No submission found with that reference.</p>}
      {f && (
        <div className="card mt-4 space-y-1 text-sm">
          <p><b>{f.referenceNo}</b> · {f.type.toLowerCase()} · submitted {fmtDate(f.createdAt)}</p>
          <p>Status: <span className="badge">{f.status.replace("_", " ").toLowerCase()}</span></p>
          {f.publicResponse && <p className="mt-2 whitespace-pre-line rounded bg-must-50 p-3"><b>Response:</b> {f.publicResponse}</p>}
        </div>
      )}
    </Container>
  );
}
