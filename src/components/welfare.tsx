import Link from "next/link";
import { ACC_STATUS_LABEL, STATUS_LABEL, UPDATE_KIND_LABEL } from "@/lib/welfare";
import { fmtDateTime } from "@/lib/utils";

const TONE: Record<string, { cls: string; dot: string }> = {
  SUBMITTED: { cls: "bg-sky-50 text-sky-800", dot: "bg-sky-500" },
  UNDER_REVIEW: { cls: "bg-amber-50 text-amber-800", dot: "bg-amber-500" },
  FORWARDED: { cls: "bg-violet-50 text-violet-800", dot: "bg-violet-500" },
  AWAITING_RESPONSE: { cls: "bg-orange-50 text-orange-800", dot: "bg-orange-500" },
  RESOLVED: { cls: "bg-emerald-50 text-emerald-700", dot: "bg-emerald-500" },
  CLOSED: { cls: "bg-slate-100 text-slate-600", dot: "bg-slate-400" },
  PENDING: { cls: "bg-sky-50 text-sky-800", dot: "bg-sky-500" },
  APPROVED: { cls: "bg-emerald-50 text-emerald-700", dot: "bg-emerald-500" },
  REJECTED: { cls: "bg-red-50 text-red-700", dot: "bg-red-500" },
  WAITLISTED: { cls: "bg-violet-50 text-violet-800", dot: "bg-violet-500" },
};

function Badge({ code, label }: { code: string; label: string }) {
  const t = TONE[code] ?? TONE.CLOSED;
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${t.cls}`}>
      <span className={`h-1.5 w-1.5 flex-none rounded-full ${t.dot}`} aria-hidden="true" />
      {label}
    </span>
  );
}

export const StatusBadge = ({ status }: { status: string }) => <Badge code={status} label={STATUS_LABEL[status] ?? status} />;
export const AccStatusBadge = ({ status }: { status: string }) => <Badge code={status} label={ACC_STATUS_LABEL[status] ?? status} />;

export const UrgentBadge = () => (
  <span className="inline-flex items-center rounded-full bg-red-600 px-2.5 py-1 text-xs font-semibold text-white">Urgent</span>
);
export const ConfidentialBadge = () => (
  <span className="inline-flex items-center rounded-full bg-slate-800 px-2.5 py-1 text-xs font-semibold text-white">Confidential</span>
);

export type UpdateRow = {
  id: string; kind: string; message: string; authorId: string; authorIsStaff: boolean; createdAt: Date;
  fromStatus: string | null; toStatus: string | null; attachmentUrl: string | null; visibleToStudent: boolean;
};

/** Complete history of a report or request. `names` is only passed for staff, so students never see officer names. */
export function Timeline({ updates, viewer, names }: { updates: UpdateRow[]; viewer: "student" | "staff"; names?: Record<string, string> }) {
  if (!updates.length) return <p className="text-sm text-slate-500">No updates yet.</p>;
  return (
    <ol className="grid gap-4">
      {updates.map((u) => {
        const who = viewer === "student"
          ? (u.authorIsStaff ? "Student Council" : "You")
          : (names?.[u.authorId] ?? (u.authorIsStaff ? "Council officer" : "Student"));
        return (
          <li key={u.id} className="relative border-l-2 border-must-100 pl-5">
            <span className="absolute -left-[7px] top-1.5 h-3 w-3 rounded-full bg-must-500" aria-hidden="true" />
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
              <span className="font-semibold text-slate-700">{who}</span>
              <span>{UPDATE_KIND_LABEL[u.kind] ?? u.kind}</span>
              {!u.visibleToStudent && <span className="rounded-full bg-slate-800 px-2 py-0.5 text-[10px] font-semibold text-white">Internal, hidden from student</span>}
              <time dateTime={u.createdAt.toISOString()}>{fmtDateTime(u.createdAt)}</time>
            </div>
            <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-slate-700">{u.message}</p>
            {u.fromStatus && u.toStatus && u.fromStatus !== u.toStatus && (
              <p className="mt-1 text-xs text-slate-500">
                {(STATUS_LABEL[u.fromStatus] ?? ACC_STATUS_LABEL[u.fromStatus] ?? u.fromStatus)} to {(STATUS_LABEL[u.toStatus] ?? ACC_STATUS_LABEL[u.toStatus] ?? u.toStatus)}
              </p>
            )}
            {u.attachmentUrl && <a href={u.attachmentUrl} target="_blank" rel="noopener noreferrer" className="mt-1 inline-block text-xs font-medium text-must-600 hover:underline">View attachment</a>}
          </li>
        );
      })}
    </ol>
  );
}

export function StatCard({ label, value, href, tone }: { label: string; value: number; href?: string; tone?: "alert" | "good" }) {
  const inner = (
    <>
      <p className={`text-3xl font-semibold tracking-tight ${tone === "alert" ? "text-red-700" : tone === "good" ? "text-emerald-700" : ""}`}>{value}</p>
      <p className="mt-1 text-sm text-slate-600">{label}</p>
    </>
  );
  return href
    ? <Link href={href} className="card hoverable !p-5">{inner}</Link>
    : <div className="card !p-5">{inner}</div>;
}
