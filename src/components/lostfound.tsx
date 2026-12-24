import Link from "next/link";
import { Icon } from "@/components/Icon";
import { reviewClaimAction } from "@/actions/lostfound";
import { CATEGORY_ICON, STATUS_LABEL, firstName } from "@/lib/lostfound";
import { fmtDate, fmtDateTime } from "@/lib/utils";

type Status = "LOST" | "FOUND" | "CLAIMED" | "RETURNED";

const TONE: Record<Status, { cls: string; dot: string }> = {
  LOST: { cls: "bg-red-50 text-red-700", dot: "bg-red-500" },
  FOUND: { cls: "bg-emerald-50 text-emerald-700", dot: "bg-emerald-500" },
  CLAIMED: { cls: "bg-amber-50 text-amber-800", dot: "bg-amber-500" },
  RETURNED: { cls: "bg-sky-50 text-sky-700", dot: "bg-sky-500" },
};

export function StatusBadge({ status, compact = false }: { status: Status; compact?: boolean }) {
  const t = TONE[status];
  const label = compact ? STATUS_LABEL[status].split(" – ")[0] : STATUS_LABEL[status];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${t.cls}`}>
      <span className={`h-1.5 w-1.5 flex-none rounded-full ${t.dot}`} aria-hidden="true" />
      {label}
    </span>
  );
}

export type CardItem = {
  id: string; kind: "LOST" | "FOUND"; status: Status; title: string; category: string; description: string;
  imageUrl: string | null; location: string; eventDate: Date; reporterName: string;
};

export function ItemCard({ item }: { item: CardItem }) {
  const canClaim = item.kind === "FOUND" && item.status === "FOUND";
  return (
    <article className="card hoverable group flex flex-col overflow-hidden !p-0">
      <Link href={`/lost-and-found/${item.id}`} className="block" aria-label={`View ${item.title}`}>
        <div className="relative aspect-[4/3] w-full overflow-hidden bg-must-50">
          {item.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={item.imageUrl} alt={item.title} loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]" />
          ) : (
            <div className="grid h-full w-full place-items-center text-5xl text-must-600" aria-hidden="true"><Icon name={CATEGORY_ICON[item.category] ?? "box"} /></div>
          )}
          <span className={`absolute left-3 top-3 rounded-full px-2.5 py-1 text-xs font-semibold shadow-soft ${item.kind === "LOST" ? "bg-red-600 text-white" : "bg-must-600 text-white"}`}>
            {item.kind === "LOST" ? "Lost" : "Found"}
          </span>
        </div>
      </Link>

      <div className="flex flex-1 flex-col gap-2 p-5">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={item.status} compact />
          <span className="inline-flex items-center gap-1.5 text-xs text-slate-500"><Icon name={CATEGORY_ICON[item.category] ?? "box"} /> {item.category}</span>
        </div>
        <h2 className="text-lg font-semibold leading-snug">
          <Link href={`/lost-and-found/${item.id}`} className="hover:underline">{item.title}</Link>
        </h2>
        <p className="line-clamp-2 text-sm leading-relaxed text-slate-600">{item.description}</p>
        <dl className="mt-1 grid gap-1 text-xs text-slate-500">
          <div className="flex gap-1.5"><dt className="sr-only">Location</dt><dd className="inline-flex items-center gap-1.5"><Icon name="location-dot" /> {item.location}</dd></div>
          <div className="flex gap-1.5"><dt className="sr-only">Date</dt><dd className="inline-flex items-center gap-1.5"><Icon name="calendar" /> {item.kind === "LOST" ? "Lost" : "Found"} on {fmtDate(item.eventDate)}</dd></div>
          <div className="flex gap-1.5"><dt className="sr-only">Reported by</dt><dd>Reported by {firstName(item.reporterName)}</dd></div>
        </dl>
        <div className="mt-auto pt-3">
          {canClaim ? (
            <Link href={`/lost-and-found/${item.id}#claim`} className="btn btn-sm w-full">I Believe This Is My Item</Link>
          ) : (
            <Link href={`/lost-and-found/${item.id}`} className="btn btn-ghost btn-sm w-full">View details</Link>
          )}
        </div>
      </div>
    </article>
  );
}

export type ClaimRow = {
  id: string; claimantName: string; studentId: string | null; contact: string; proof: string;
  status: "PENDING" | "APPROVED" | "REJECTED"; reviewNote: string | null; createdAt: Date;
};

const CLAIM_TONE = {
  PENDING: "bg-amber-50 text-amber-800",
  APPROVED: "bg-emerald-50 text-emerald-700",
  REJECTED: "bg-slate-100 text-slate-600",
} as const;

/** Private review list: only ever rendered for the item's reporter and Council administrators. */
export function ClaimReview({ claims, kind }: { claims: ClaimRow[]; kind: "LOST" | "FOUND" }) {
  const noun = kind === "FOUND" ? "claim" : "message from a finder";
  return (
    <section aria-labelledby="claims-h" className="mt-10">
      <h2 id="claims-h" className="text-xl font-semibold">Requests to review ({claims.length})</h2>
      <p className="mt-1 text-sm text-slate-600">
        Check each {noun} carefully before approving. Ask for details only the real owner would know. These details are private.
      </p>
      <div className="mt-4 grid gap-4">
        {claims.map((c) => (
          <div key={c.id} className="card !p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-semibold">{c.claimantName}</p>
              <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${CLAIM_TONE[c.status]}`}>
                {c.status === "PENDING" ? "Waiting for review" : c.status === "APPROVED" ? "Approved" : "Rejected"}
              </span>
            </div>
            <dl className="mt-2 grid gap-1 text-sm text-slate-600 sm:grid-cols-2">
              <div><dt className="inline text-slate-500">Contact: </dt><dd className="inline break-all">{c.contact}</dd></div>
              {c.studentId && <div><dt className="inline text-slate-500">Student ID: </dt><dd className="inline">{c.studentId}</dd></div>}
              <div><dt className="inline text-slate-500">Sent: </dt><dd className="inline">{fmtDateTime(c.createdAt)}</dd></div>
            </dl>
            <p className="mt-3 whitespace-pre-line rounded-xl bg-must-50 p-3 text-sm leading-relaxed text-slate-700">{c.proof}</p>
            {c.reviewNote && <p className="mt-2 text-xs text-slate-500">Your note: {c.reviewNote}</p>}
            {c.status !== "REJECTED" && (
              <form action={reviewClaimAction} className="mt-3 grid gap-2 sm:flex sm:items-center">
                <input type="hidden" name="claimId" value={c.id} />
                <input name="note" maxLength={300} placeholder="Note to the student (optional)" className="input sm:flex-1" aria-label="Note to the student" />
                {c.status === "PENDING" && <button name="decision" value="APPROVE" className="btn btn-sm">Approve</button>}
                <button name="decision" value="REJECT" className="btn btn-ghost btn-sm">{c.status === "APPROVED" ? "Withdraw approval" : "Reject"}</button>
              </form>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
