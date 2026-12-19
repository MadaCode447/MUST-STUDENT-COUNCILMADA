import Link from "next/link";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { sendStudentEmailVerificationAction } from "@/actions/admin";
import { Flash } from "@/components/ui";

const normalise = (value: string) => value.trim().replace(/\s+/g, " ").toLocaleLowerCase();

export default async function StudentEmailVerification({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string; q?: string }> }) {
  const q = await searchParams;
  await requirePermission("registry.manage");
  const term = q.q?.trim();
  const students = await db.studentRegistry.findMany({
    where: {
      active: true,
      ...(term ? { OR: [
        { regNumber: { contains: term, mode: "insensitive" as const } },
        { fullName: { contains: term, mode: "insensitive" as const } },
        { programme: { contains: term, mode: "insensitive" as const } },
      ] } : {}),
    },
    orderBy: { fullName: "asc" },
    take: 200,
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
  const verifiedCount = users.filter((user) => user.emailVerifiedAt && user.email === `${user.regNumber?.toLowerCase()}@must.ac.mw`).length;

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
      <Flash {...q} />
      <div className="my-4 grid gap-3 sm:grid-cols-3">
        <div className="card"><p className="text-sm text-slate-500">Active registry records shown</p><p className="text-2xl font-bold">{students.length}</p></div>
        <div className="card"><p className="text-sm text-slate-500">Have website accounts</p><p className="text-2xl font-bold">{users.length}</p></div>
        <div className="card"><p className="text-sm text-slate-500">Email verified</p><p className="text-2xl font-bold">{verifiedCount}</p></div>
      </div>
      <form className="my-4 flex flex-wrap gap-2">
        <input name="q" defaultValue={term} placeholder="Search name, registration number or programme" className="input max-w-md" />
        <button className="btn">Search</button>
      </form>
      <div className="card overflow-x-auto !p-0">
        <table className="w-full min-w-[760px]">
          <thead><tr><th className="th">Student</th><th className="th">Official MUST email</th><th className="th">Verification status</th><th className="th">Action</th></tr></thead>
          <tbody>
            {students.map((student) => {
              const user = userByReg.get(student.regNumber);
              const email = `${student.regNumber.toLowerCase()}@must.ac.mw`;
              const identityMatches = !!user && normalise(user.name) === normalise(student.fullName) &&
                !!student.programme && normalise(user.programme ?? "") === normalise(student.programme);
              const verified = !!user?.emailVerifiedAt && user.email === email;
              const status = !user ? "Account not created" : !identityMatches ? "Account details need correction" :
                verified ? "Verified" : pendingIds.has(user.id) ? "Link sent — awaiting click" : "Not yet verified";
              return (
                <tr key={student.id} className="border-t border-slate-100">
                  <td className="td"><b>{student.fullName}</b><br /><span className="text-xs text-slate-500">{student.regNumber} · {student.programme}</span></td>
                  <td className="td text-sm">{email}</td>
                  <td className="td text-sm">{status}</td>
                  <td className="td">
                    {user && identityMatches && !verified
                      ? <form action={sendStudentEmailVerificationAction}>
                          <input type="hidden" name="regNumber" value={student.regNumber} />
                          <button className="btn btn-sm">{pendingIds.has(user.id) ? "Resend link" : "Send verification link"}</button>
                        </form>
                      : verified ? <span className="text-sm font-medium text-green-700">Verified ✓</span>
                      : <span className="text-xs text-slate-500">{!user ? "Student must register first." : "Correct the account details first."}</span>}
                  </td>
                </tr>
              );
            })}
            {students.length === 0 && <tr><td className="td text-center text-slate-500" colSpan={4}>No active registry records found.</td></tr>}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-xs text-slate-500">Showing up to 200 active students. Email links expire after 24 hours and each new link invalidates the previous unused link.</p>
    </>
  );
}
