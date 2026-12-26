import Link from "next/link";
import { registerAction } from "@/actions/auth";
import { db } from "@/lib/db";
import { Container, Field, Flash } from "@/components/ui";
import { PreserveForm } from "@/components/PreserveForm";
import { PasswordField } from "@/components/PasswordField";
import { programmeDisplayName } from "@/lib/programmes";

export const metadata = { title: "Register" };

export default async function Register({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const q = await searchParams;
  // Show full programme names only; short uppercase registry codes are not user-facing options.
  const programmeRows = await db.studentRegistry.findMany({
    where: { active: true, programme: { not: null } },
    select: { programme: true },
    distinct: ["programme"],
    orderBy: { programme: "asc" },
  });
  const fullProgrammes = Array.from(new Map(programmeRows.filter((row) => row.programme).map((row) => [programmeDisplayName(row.programme!), programmeDisplayName(row.programme!)])).entries()).map(([programme]) => programme).sort((a, b) => a.localeCompare(b));

  return (
    <Container className="max-w-md">
      <h1 className="text-3xl font-bold">Create your account</h1>
      <p className="mt-2 text-sm text-slate-600">
        Enter your official details exactly as they appear on the Student Registry. Your MUST email is generated automatically from your registration number. After creating your account, log in and click Send verification link on your dashboard.
      </p>
      <div className="card mt-6">
        <Flash {...q} />
        <PreserveForm action={registerAction} storageKey="register" className="space-y-4">
          <Field label="Full name" name="name" required />
          <Field label="Registration number" name="regNumber" required />
          <div>
            <label htmlFor="programme" className="label">School and Programme *</label>
            <select
              id="programme"
              name="programme"
              required
              disabled={fullProgrammes.length === 0}
              defaultValue=""
              className="input"
            >
              <option value="" disabled>
                {fullProgrammes.length === 0 ? "Programmes are not available yet" : "Select your programme"}
              </option>
              {fullProgrammes.map((row) => row.programme ? (
                <option key={row.programme} value={row.programme}>{row.programme}</option>
              ) : null)}
            </select>
            <p className="mt-1.5 text-xs text-neutral-500">
              Select the programme that matches your official Student Registry record.
              {fullProgrammes.length === 0 && " Please contact the Student Council because the active full programme list is not available."}
            </p>
          </div>
          <Field label="Year of study (optional)" name="yearOfStudy" type="number" />
          <PasswordField label="Password" name="password" required autoComplete="new-password" help="At least 10 characters." />
          <button className="btn w-full">Register</button>
        </PreserveForm>
        <p className="mt-4 text-sm text-slate-500">Already registered? <Link href="/login" className="text-must-600 underline">Log in</Link></p>
      </div>
    </Container>
  );
}
