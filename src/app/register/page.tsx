import Link from "next/link";
import { registerAction } from "@/actions/auth";
import { db } from "@/lib/db";
import { Container, Field, Flash } from "@/components/ui";
import { PreserveForm } from "@/components/PreserveForm";

export const metadata = { title: "Register" };

const schoolOrder = [
  "Malawi Institute of Technology (MIT)",
  "Ndata School of Climate and Earth Sciences (NSCES)",
  "Academy of Medical Sciences (AMS)",
  "Bingu School of Culture and Heritage (BISCH)",
] as const;

// Keep school grouping consistent with MUST's published school structure.
// The programme values themselves still come directly from the active Student Registry.
const programmeSchool: Record<string, (typeof schoolOrder)[number]> = {
  "Bachelor Of Engineering Biomedical Engineering (Hons)": "Malawi Institute of Technology (MIT)",
  "Bachelor Of Engineering Chemical Engineering (Hons)": "Malawi Institute of Technology (MIT)",
  "Bachelor Of Engineering In Manufacturing Engineering (Hons)": "Malawi Institute of Technology (MIT)",
  "Bachelor Of Engineering Metallurgy And Materials Engineering (Hons)": "Malawi Institute of Technology (MIT)",
  "Bachelor Of Science In Business Information Technology": "Malawi Institute of Technology (MIT)",
  "Bachelor Of Science In Computer Systems And Security": "Malawi Institute of Technology (MIT)",
  "Bachelor Of Science In Food Science And Technology": "Malawi Institute of Technology (MIT)",
  "Bachelor Of Science In Sciences Education": "Malawi Institute of Technology (MIT)",

  "Bachelor Of Science In Disaster Risk Management": "Ndata School of Climate and Earth Sciences (NSCES)",
  "Bachelor Of Science In Earth Sciences": "Ndata School of Climate and Earth Sciences (NSCES)",
  "Bachelor Of Science In Geo-Information And Earth Observation Science": "Ndata School of Climate and Earth Sciences (NSCES)",
  "Bachelor Of Science In Meteorology And Climate Sciences": "Ndata School of Climate and Earth Sciences (NSCES)",
  "Bachelor Of Science In Petroleum Resources (Oil And Gas)": "Ndata School of Climate and Earth Sciences (NSCES)",
  "Bachelor Of Science In Sustainable Energy Systems": "Ndata School of Climate and Earth Sciences (NSCES)",
  "Bachelor Of Science In Water Science And Management": "Ndata School of Climate and Earth Sciences (NSCES)",
  "Bachelor Of Engineering In Sustainable Energy Engineering (Honours)": "Ndata School of Climate and Earth Sciences (NSCES)",

  "Bachelor Of Science In Immunology": "Academy of Medical Sciences (AMS)",
  "Bachelor Of Science In Medical Imaging (Diagnostic Radiography)": "Academy of Medical Sciences (AMS)",
  "Bachelor Of Science In Medical Imaging (Diagnostic Ultrasound)": "Academy of Medical Sciences (AMS)",
  "Bachelor Of Science In Medical Microbiology": "Academy of Medical Sciences (AMS)",
  "Bachelor Of Science In Sports Sciences": "Academy of Medical Sciences (AMS)",

  "Bachelor Of Arts In African Musicology": "Bingu School of Culture and Heritage (BISCH)",
  "Bachelor Of Arts In Archives And Record Management": "Bingu School of Culture and Heritage (BISCH)",
  "Bachelor Of Arts In Cultural Economy": "Bingu School of Culture and Heritage (BISCH)",
  "Bachelor Of Arts In Indigenous Knowledge Systems And Practices": "Bingu School of Culture and Heritage (BISCH)",
  "Bachelor Of Arts Language, Communication And Culture": "Bingu School of Culture and Heritage (BISCH)",
};

export default async function Register({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const q = await searchParams;
  // Programme names remain sourced from active official Student Registry records.
  const programmeRows = await db.studentRegistry.findMany({
    where: { active: true, programme: { not: null } },
    select: { programme: true },
    distinct: ["programme"],
    orderBy: { programme: "asc" },
  });

  const programmesBySchool = new Map<string, string[]>(
    schoolOrder.map((school) => [school, []])
  );
  const unassignedProgrammes: string[] = [];

  for (const row of programmeRows) {
    if (!row.programme) continue;
    const school = programmeSchool[row.programme];
    if (!school) {
      unassignedProgrammes.push(row.programme);
      continue;
    }
    programmesBySchool.get(school)?.push(row.programme);
  }

  return (
    <Container className="max-w-md">
      <h1 className="text-3xl font-bold">Create your account</h1>
      <p className="mt-2 text-sm text-slate-600">
        Enter your official details exactly as they appear on the Student Registry. Your MUST email is generated automatically from your registration number. After your details are checked, the Student Council will send you a verification link.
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
              disabled={programmeRows.length === 0 || unassignedProgrammes.length > 0}
              defaultValue=""
              className="input"
            >
              <option value="" disabled>
                {programmeRows.length === 0
                  ? "Programmes are not available yet"
                  : unassignedProgrammes.length > 0
                    ? "Programme list needs school verification"
                    : "Select your programme"}
              </option>
              {schoolOrder.map((school) => {
                const programmes = programmesBySchool.get(school) ?? [];
                return programmes.length > 0 ? (
                  <optgroup key={school} label={school}>
                    {programmes.map((programme) => (
                      <option key={programme} value={programme}>{programme}</option>
                    ))}
                  </optgroup>
                ) : null;
              })}
            </select>
            <p className="mt-1.5 text-xs text-neutral-500">
              Select your programme under the school that offers it. Programme names match the active Student Registry.
              {programmeRows.length === 0 && " Please contact the Student Council because the active student programme list has not been uploaded."}
              {unassignedProgrammes.length > 0 && " Registration is temporarily unavailable until every listed programme has been assigned to its correct school."}
            </p>
          </div>
          <Field label="Year of study (optional)" name="yearOfStudy" type="number" />
          <Field label="Password" name="password" type="password" required help="At least 10 characters." />
          <button className="btn w-full">Register</button>
        </PreserveForm>
        <p className="mt-4 text-sm text-slate-500">Already registered? <Link href="/login" className="text-must-600 underline">Log in</Link></p>
      </div>
    </Container>
  );
}
