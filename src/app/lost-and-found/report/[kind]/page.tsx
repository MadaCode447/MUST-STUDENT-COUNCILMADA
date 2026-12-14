import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { reportItemAction } from "@/actions/lostfound";
import { Container, Field, FileField, Flash, PageHeader, Select, TextArea } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { CATEGORIES, HELD_BY, todayInput } from "@/lib/lostfound";

export const metadata = { title: "Report an item | Lost & Found" };

export default async function ReportItem({ params, searchParams }: {
  params: Promise<{ kind: string }>; searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const { kind } = await params;
  if (kind !== "lost" && kind !== "found") notFound();
  const user = await requireUser();
  const sp = await searchParams;
  const isLost = kind === "lost";

  return (
    <>
      <PageHeader
        title={isLost ? "Report a lost item" : "Report a found item"}
        sub={isLost
          ? "Describe what you lost and where. Your report is published straight away so others can recognise it."
          : "Thank you for picking it up. Describe what you found so the owner can recognise it, without giving away every detail."}
      />
      <Container>
        <Flash ok={sp.ok} error={sp.error} />
        <form action={reportItemAction} className="card mx-auto grid max-w-3xl gap-5 md:grid-cols-2">
          <input type="hidden" name="kind" value={isLost ? "LOST" : "FOUND"} />
          {/* Honeypot for bots. Hidden from people and screen readers. */}
          <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
            <label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label>
          </div>

          <div className="md:col-span-2">
            <Field label="Item name" name="title" required placeholder={isLost ? "e.g. Black Samsung phone" : "e.g. Blue water bottle"} />
          </div>
          <Select label="Category *" name="category" options={CATEGORIES.map((c) => [c, c] as [string, string])} />
          <div>
            <label htmlFor="date" className="label">{isLost ? "Date it was lost *" : "Date it was found *"}</label>
            <input id="date" name="date" type="date" required defaultValue={todayInput()} max={todayInput()} className="input" />
          </div>
          <div className="md:col-span-2">
            <TextArea label="Description" name="description" required rows={4} />
            <p className="mt-1.5 text-xs text-slate-500">Colour, brand, size, stickers or marks. {!isLost && "Keep one detail back so only the real owner can confirm it."}</p>
          </div>
          <div className="md:col-span-2">
            <Field label={isLost ? "Where it was lost" : "Where it was found"} name="location" required placeholder="e.g. Library, 2nd floor" />
          </div>
          <div className="md:col-span-2">
            <FileField label={isLost ? "Photo of the item (optional)" : "Photo of the item (recommended)"} name="image" />
            <p className="mt-1.5 text-xs text-slate-500">JPG, PNG or WebP, up to 5 MB. Don't photograph ID numbers or card details.</p>
          </div>
          {!isLost && (
            <div className="md:col-span-2">
              <Select label="Where is the item now? *" name="heldBy" options={Object.entries(HELD_BY) as [string, string][]} />
            </div>
          )}
          <Field label="Your name" name="reporterName" required defaultValue={user.name} />
          <Field label="Phone or email" name="contact" required defaultValue={user.phone ?? user.email} help="Private. Never shown publicly." />

          <p className="rounded-xl bg-must-50 p-3 text-xs leading-relaxed text-slate-600 md:col-span-2">
            Only your first name is shown publicly. Your contact details are shared only with administrators and with a student whose request you approve.
          </p>
          <div className="flex flex-wrap items-center gap-3 md:col-span-2">
            <SubmitButton pendingText="Publishing…">{isLost ? "Publish lost item report" : "Publish found item report"}</SubmitButton>
            <Link href="/lost-and-found" className="btn btn-ghost">Cancel</Link>
          </div>
        </form>
      </Container>
    </>
  );
}
