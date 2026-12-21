import Link from "next/link";
import { registerAction } from "@/actions/auth";
import { db } from "@/lib/db";
import { Container, Field, Flash } from "@/components/ui";

export const metadata = { title: "Register" };

export default async function Register({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const q = await searchParams;
  // Build the dropdown from active official Student Registry entries so the
  // submitted programme matches the exact value used by registration checks.
  const programmeRows = await db.studentRegistry.findMany({
    where: { active: true, programme: { not: null } },
    select: { faculty: true, programme: true },
    distinct: ["faculty", "programme"],
    orderBy: [{ faculty: "asc" }, { programme: "asc" }],
  });
  const programmesBySchool = new Map<string, string[]>();
  for (const row of programmeRows) {
    if (!row.programme) continue;
    const school = row.faculty.trim() || "Other programmes";
    const existing = programmesBySchool.get(school) ?? [];
    existing.push(row.programme);
    programmesBySchool.set(school, existing);
  }

  return (
    <Container className="max-w-md">
      <h1 className="text-3xl font-bold">Create your account</h1>
      <p className="mt-2 text-sm text-slate-600">
        Enter your official details exactly as they appear on the Student Registry. Your MUST email is generated automatically from your registration number. After your details are checked, the Student Council will send you a verification link.
      </p>
      <div className="card mt-6">
        <Flash {...q} />
        <form action={registerAction} className="space-y-4">
          <Field label="Full name" name="name" required />
          <Field label="Registration number" name="regNumber" required />
          <div>
            <label htmlFor="programme" className="label">Programme *</label>
            <select
              id="programme"
              name="programme"
              required
              disabled={programmesBySchool.size === 0}
              defaultValue=""
              className="input"
            >
              <option value="" disabled>
                {programmesBySchool.size === 0 ? "Programmes are not available yet" : "Select your programme"}
              </option>
              {[...programmesBySchool.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([school, programmes]) => (
                <optgroup key={school} label={school}>
                  {programmes.map((programme) => (
                    <option key={programme} value={programme}>{programme}</option>
                  ))}
                </optgroup>
              ))}
            </select>
            <p className="mt-1.5 text-xs text-neutral-500">
              Choose the programme exactly as it appears on your official Student Registry record.
              {programmesBySchool.size === 0 && " Please contact the Student Council because the active student programme list has not been uploaded."}
            </p>
          </div>
          <Field label="Year of study (optional)" name="yearOfStudy" type="number" />
          <Field label="Password" name="password" type="password" required help="At least 10 characters." />
          <button className="btn w-full">Register</button>
        </form>
        <p className="mt-4 text-sm text-slate-500">Already registered? <Link href="/login" className="text-must-600 underline">Log in</Link></p>
      </div>
    </Container>
  );
}
