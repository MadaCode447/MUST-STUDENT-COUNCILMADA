import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { submitOffCampusReportAction, submitOnCampusReportAction } from "@/actions/welfare";
import { Check, Container, Field, FileField, Flash, PageHeader, Select, TextArea } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { OFF_CAMPUS_CATEGORIES, OFF_CAMPUS_TYPES, ON_CAMPUS_CATEGORIES, hallOptions, roomOptions, todayInput } from "@/lib/welfare";

export const metadata = { title: "Report a problem | Student Welfare" };

export default async function ReportPage({ params, searchParams }: {
  params: Promise<{ area: string }>; searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const { area } = await params;
  if (area !== "on-campus" && area !== "off-campus") notFound();
  await requireUser();
  const sp = await searchParams;
  const on = area === "on-campus";

  return (
    <>
      <PageHeader
        title={on ? "Report an accommodation problem" : "Report an off-campus welfare issue"}
        sub={on ? "Choose your hall and room, then tell us what is wrong. You will get a reference number to follow up." : "Tell us about a problem where you stay outside campus. You do not need a hall or room number."}
      />
      <Container>
        <Flash ok={sp.ok} error={sp.error} />
        <form action={on ? submitOnCampusReportAction : submitOffCampusReportAction} className="card mx-auto grid max-w-3xl gap-5 md:grid-cols-2">
          {/* Honeypot for bots. Hidden from people and screen readers. */}
          <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
            <label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label>
          </div>

          {on ? (
            <>
              <Select label="Hall *" name="hall" options={hallOptions} />
              <Select label="Room *" name="room" options={roomOptions} />
              <div className="md:col-span-2"><Select label="What is the problem? *" name="category" options={ON_CAMPUS_CATEGORIES} /></div>
            </>
          ) : (
            <>
              <div className="md:col-span-2"><Field label="General area or location" name="location" required placeholder="e.g. Chichiri, Thyolo Road" help="The general area is enough. Do not write your full address." /></div>
              <Select label="Type of accommodation *" name="accommodationType" options={OFF_CAMPUS_TYPES.map((t) => [t, t] as [string, string])} />
              <Select label="What is the problem? *" name="category" options={OFF_CAMPUS_CATEGORIES} />
            </>
          )}

          <div className="md:col-span-2">
            <TextArea label="Describe the problem" name="description" required rows={5} />
            <p className="mt-1.5 text-xs text-slate-500">What happened, since when, and what you have already tried. At least 15 characters.</p>
          </div>
          <div>
            <label htmlFor="date" className="label">Date the problem occurred *</label>
            <input id="date" name="date" type="date" required defaultValue={todayInput()} max={todayInput()} className="input" />
          </div>
          <div>
            <FileField label="Photo or supporting evidence (optional)" name="evidence" accept="image/jpeg,image/png,image/webp,application/pdf" />
            <p className="mt-1.5 text-xs text-slate-500">JPG, PNG, WebP or PDF. Photos up to 5 MB, PDFs up to 10 MB.</p>
          </div>

          <div className="grid gap-3 md:col-span-2">
            {!on && <Check label="I need urgent assistance" name="urgent" />}
            <Check label="Handle this confidentially (only authorised welfare officers will see it)" name="confidential" />
          </div>

          <p className="rounded-xl bg-must-50 p-3 text-xs leading-relaxed text-slate-600 md:col-span-2">
            Your report is private. Only you and authorised Council welfare officers can read it, and it is never shown publicly.
            Choose confidential handling for harassment or any sensitive concern, and avoid uploading evidence you would not want stored.
          </p>
          <div className="flex flex-wrap items-center gap-3 md:col-span-2">
            <SubmitButton pendingText="Sending…">Send report</SubmitButton>
            <Link href="/welfare" className="btn btn-ghost">Cancel</Link>
          </div>
        </form>
      </Container>
    </>
  );
}
