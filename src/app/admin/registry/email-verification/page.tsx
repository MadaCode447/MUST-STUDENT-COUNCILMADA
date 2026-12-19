import Link from "next/link";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { sendStudentEmailVerificationAction } from "@/actions/admin";
import { Flash } from "@/components/ui";

const normalise = (value: string) => value.trim().replace(/\\s+/g, " ").toLocaleLowerCase();
const PAGE_SIZE = 100;
const statuses = ["all", "account-missing", "details-correction", "verified", "pending", "unverified"] as const;
type StatusFilter = (typeof statuses)[number];

function pageUrl(page: number, term: string, status: StatusFilter) {
  const params = new URLSearchParams();
  if (term) params.set("q", term);
  if (status !== "all") params.set("status", status);
  params.set("page", String(page));
  return `/admin/registry/email-verification?${params.toString()}`;
}

export default async function StudentEmailVerification({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string; q?: string; page?: string; status?: string }> }) {
  const params = await searchParams;
  await requirePermission("registry.manage");
  const term = params.q?.trim() ?? "";
  const status = statuses.includes(params.status as StatusFilter) ? (params.status as StatusFilter) : "all";
  const requestedPage = Math.max(1, Number.parseInt(params.page ?? "1", 10) || 1);

  // Load the complete matching active registry set so status filters and totals
  // remain accurate across every page, rather than silently stopping at 200.
  const students = await db.studentRegistry.findMany({
    where: {
      active: true,
      ...(term ? { OR: [
        { regNumber: { contains: term, mode: "insensitive" as const } },
        { fullName: { contains: term, mode: "insensitive" as const } },
        { programme: { contains: term, mode: "insensitive" as const } },
      ] } : {}),
    },
    orderBy: [{ fullName: "asc" }, { regNumber: "asc" }],
  });

  const users = students.length ? await db.user.findMany({
    where: { regNumber: { in: students.map((student) => student.regNumber) } },
    select: { id: true, regNumber: true, name: true, programme: true, email: true, emailVerifiedAt: true },
  }) : [];
  const userByReg = new Map(users.map((user) => [user.regNumber, user]));
  const pendingTokens = users.length ? await db.emailToken.findMany({
    where: { userId: { in: users.map((user) => user.id) }, type: "VERIFY_EMAIL", usedAt: null, expiresAt: { gt: new Date() } },
    select: { userId: true },
  }) : [];
  const pendingIds = new Set(pendingTokens.map((token) => token.userId));

  const rows = students.map((student) => {
    const user = userByReg.get(student.regNumber);
    const email = `${student.regNumber.toLowerCase()}@must.ac.mw`;
    const identityMatches = !!user && normalise(user.name) === normalise(student.fullName) &&
      !!student.programme && normalise(user.programme ?? "") === normalise(student.programme);
    const verified = !!user?.emailVerifiedAt && user.email === email;
    const rowStatus: StatusFilter = !user ? "account-missing" : !identityMatches ? "details-correction" :
      verified ? "verified" : pendingIds.has(user.id) ? "pending" : "unverified";
    return { student, user, email, identityMatches, verified, rowStatus };
  });

  const filteredRows = status === "all" ? rows : rows.filter((row) => row.rowStatus === status);
  const totalPages = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
  const currentPage = Math.min(requestedPage, totalPages);
  const pageRows = filteredRows.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const accountCount = rows.filter((row) => !!row.user).length;
  const verifiedCount = rows.filter((row) => row.rowStatus === "verified").length;

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Student email verification</h1>
          <p className="mt-2 max-w-3xl text-sm text-slate-600">
            Send a one-time verification link to each student's official MUST email, generated as registrationnumber@must.ac.mw.
            The student must open the link and press the verification button. Opening the link alone does not verify the email.
          </p>
        </div>
        <Link href="/admin/registry" className="text-sm text-must-600 underline">Back to Student Registry</Link>
      </div>
      <Flash {...params} />
      <div className="my-4 grid gap-3 sm:grid-cols-3">
        <div className="card"><p className="text-sm text-slate-500">Active registry records matching search</p><p className="text-2xl font-bold">{rows.length}</p></div>
        <div className="card"><p className="text-sm text-slate-500">Have website accounts</p><p className="text-2xl font-bold">{accountCount}</p></div>
        <div className="card"><p className="text-sm text-slate-500">Email verified</p><p className="text-2xl font-bold">{verifiedCount}</p></div>
      </div>
      <form method="get" className="my-4 flex flex-wrap items-center gap-2">
        <input name="q" defaultValue={term} placeholder="Search name, registration number or programme" className="input max-w-md" />
        <select name="status" defaultValue={status} className="input max-w-xs">
          <option value="all">All students</option>
          <option value="account-missing">Account not created</option>
          <option value="details-correction">Account details need correction</option>
          <option value="pending">Link sent — awaiting click</option>
          <option value="unverified">Not yet verified</option>
          <option value="verified">Verified</option>
        </select>
        <button className="btn">Apply</button>
      </form>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-sm text-slate-600">
        <p>Showing {filteredRows.length === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1}–{Math.min(currentPage * PAGE_SIZE, filteredRows.length)} of {filteredRows.length} matching students</p>
        <p>Page {currentPage} of {totalPages} · {PAGE_SIZE} per page</p>
      </div>
      <div className="card overflow-x-auto !p-0">
        <table className="w-full min-w-[760px]">
          <thead><tr><th className="th">Student</th><th className="th">Official MUST email</th><th className="th">Verification status</th><th className="th">Action</th></tr></thead>
          <tbody>
            {pageRows.map(({ student, user, email, identityMatches, verified, rowStatus }) => {
              const statusLabel = rowStatus === "account-missing" ? "Account not created" :
                rowStatus === "details-correction" ? "Account details need correction" :
                rowStatus === "verified" ? "Verified" :
                rowStatus === "pending" ? "Link sent — awaiting click" : "Not yet verified";
              return (
                <tr key={student.id} className="border-t border-slate-100">
                  <td className="td"><b>{student.fullName}</b><br /><span className="text-xs text-slate-500">{student.regNumber} · {student.programme}</span></td>
                  <td className="td text-sm">{email}</td>
                  <td className="td text-sm">{statusLabel}</td>
                  <td className="td">
                    {user && identityMatches && !verified
                      ? <form action={sendStudentEmailVerificationAction}>
                          <input type="hidden" name="regNumber" value={student.regNumber} />
                          <button className="btn btn-sm">{rowStatus === "pending" ? "Resend link" : "Send verification link"}</button>
                        </form>
                      : verified ? <span className="text-sm font-medium text-green-700">Verified ✓</span>
                      : <span className="text-xs text-slate-500">{!user ? "Student must register first." : "Correct the account details first."}</span>}
                  </td>
                </tr>
              );
            })}
            {pageRows.length === 0 && <tr><td className="td text-center text-slate-500" colSpan={4}>No students match these search and filter settings.</td></tr>}
          </tbody>
        </table>
      </div>
      <nav aria-label="Student list pages" className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <Link aria-disabled={currentPage <= 1} className={currentPage <= 1 ? "btn btn-sm pointer-events-none opacity-50" : "btn btn-sm"} href={pageUrl(Math.max(1, currentPage - 1), term, status)}>Previous</Link>
        <span className="text-sm text-slate-600">Page {currentPage} of {totalPages}</span>
        <Link aria-disabled={currentPage >= totalPages} className={currentPage >= totalPages ? "btn btn-sm pointer-events-none opacity-50" : "btn btn-sm"} href={pageUrl(Math.min(totalPages, currentPage + 1), term, status)}>Next</Link>
      </nav>
      <p className="mt-3 text-xs text-slate-500">All matching active registry records are included across pages. Email links expire after 24 hours and each new link invalidates the previous unused link.</p>
    </>
  );
}
