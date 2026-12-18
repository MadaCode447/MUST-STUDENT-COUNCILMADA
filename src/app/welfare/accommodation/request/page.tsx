import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { submitAccommodationRequestAction } from "@/actions/welfare";
import { Check, Container, Field, FileField, Flash, PageHeader, Select, TextArea } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { HOUSING_DISCLAIMER, OFF_CAMPUS_TYPES, REQUEST_TYPES, REQUEST_TYPE_LABEL } from "@/lib/welfare";

export const metadata = { title: "Request on-campus accommodation | Student Welfare" };

export default async function RequestAccommodation({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const user = await requireUser();
  const sp = await searchParams;

  return (
    <>
      <PageHeader title="Request on-campus accommodation" sub="Ask the Student Council to support your request for a place in the halls of residence." />
      <Container>
        <Flash ok={sp.ok} error={sp.error} />
        <p className="mx-auto mb-6 max-w-3xl rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-relaxed text-amber-900">{HOUSING_DISCLAIMER}</p>

        {!user.studentVerified || !user.regNumber ? (
          <div className="card mx-auto max-w-3xl">
            <h2 className="text-lg font-semibold">Your student ID needs to be verified first</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Requests are only accepted from students whose registration number is verified against the official student list.
              Please contact the Student Council to have your registration number checked, then come back.
            </p>
            <Link href="/welfare" className="btn btn-ghost mt-4">Back</Link>
          </div>
        ) : (
          <form action={submitAccommodationRequestAction} className="card mx-auto grid max-w-3xl gap-5 md:grid-cols-2">
            <div>
              <p className="label">Student name</p>
              <p className="input !bg-must-50">{user.name}</p>
            </div>
            <div>
              <p className="label">Verified student ID</p>
              <p className="input !bg-must-50">{user.regNumber}</p>
            </div>
            <div className="md:col-span-2">
              <Select label="What are you asking for? *" name="requestType" options={REQUEST_TYPES.map((t) => [t, REQUEST_TYPE_LABEL[t]] as [string, string])} />
            </div>
            <Field label="Programme" name="programme" required defaultValue={user.programme} />
            <Select label="Year of study *" name="yearOfStudy" defaultValue={String(user.yearOfStudy ?? 1)} options={[1, 2, 3, 4, 5, 6].map((y) => [String(y), `Year ${y}`] as [string, string])} />
            <Select label="Where do you stay now? *" name="currentSituation" options={OFF_CAMPUS_TYPES.map((t) => [t, t] as [string, string])} />
            <Field label="General off-campus area" name="location" required placeholder="e.g. Chichiri" help="The general area is enough." />
            <div className="md:col-span-2">
              <TextArea label="Why do you need a place on campus?" name="reason" required rows={6} />
              <p className="mt-1.5 text-xs text-slate-500">Explain your circumstances clearly. At least 30 characters.</p>
            </div>
            <div className="md:col-span-2">
              <FileField label="Supporting document (optional)" name="document" accept="image/jpeg,image/png,image/webp,application/pdf" />
              <p className="mt-1.5 text-xs text-slate-500">For example a letter or a lease notice. JPG, PNG, WebP or PDF.</p>
            </div>
            <div className="md:col-span-2"><Check label="My situation is urgent" name="urgent" /></div>
            <div className="flex flex-wrap items-center gap-3 md:col-span-2">
              <SubmitButton pendingText="Sending…">Send request</SubmitButton>
              <Link href="/welfare" className="btn btn-ghost">Cancel</Link>
            </div>
          </form>
        )}
      </Container>
    </>
  );
}
