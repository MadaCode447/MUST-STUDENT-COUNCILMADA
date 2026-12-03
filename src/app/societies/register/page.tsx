import { requireUser } from "@/lib/auth";
import { Check, Container, Field, FileField, Flash, PageHeader, TextArea } from "@/components/ui";
import { registerSocietyAction } from "@/actions/societies";
import { LEADER_ROLES } from "@/lib/societies";

export const metadata = { title: "Register a society" };

export default async function RegisterSociety({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  await requireUser();
  const sp = await searchParams;
  return (
    <>
      <PageHeader title="Register a society" sub="Each academic programme can have one society. Your request is reviewed by the Students Council administrator before it appears publicly." />
      <Container className="max-w-3xl">
        <Flash ok={sp.ok} error={sp.error} />
        <form action={registerSocietyAction} className="card grid gap-4 md:grid-cols-2">
          <Field label="Society name" name="name" required placeholder="e.g. MUST Meteorological Organisation" />
          <Field label="Academic programme" name="programme" required placeholder="e.g. Meteorology and Climate Sciences" />
          <div className="md:col-span-2"><TextArea label="Description" name="description" rows={4} required /></div>
          <div className="md:col-span-2"><TextArea label="Objectives" name="objectives" rows={4} /></div>
          <div className="md:col-span-2"><FileField label="Society logo (JPG, PNG or WebP, max 5 MB)" name="logo" /></div>

          <div className="md:col-span-2 border-t border-black/5 pt-4">
            <h2 className="font-semibold">Leadership</h2>
            <p className="text-sm text-slate-500">Fill in the officers you can. Empty rows are skipped.</p>
          </div>
          {LEADER_ROLES.map((role, i) => (
            <div key={role} className="grid gap-3 sm:grid-cols-2 md:col-span-2">
              <Field label={`${role} name`} name={`leader_${i}_name`} />
              <Field label={`${role} email (optional)`} name={`leader_${i}_email`} type="email" />
            </div>
          ))}

          <div className="md:col-span-2 border-t border-black/5 pt-4">
            <h2 className="font-semibold">Contact</h2>
          </div>
          <Field label="Contact person" name="contactName" />
          <Field label="Contact email" name="contactEmail" type="email" />
          <Field label="Contact phone" name="contactPhone" />

          <div className="md:col-span-2">
            <Check label="I confirm the information is accurate and the society represents this academic programme." name="confirm" />
          </div>
          <div className="md:col-span-2"><button className="btn w-full md:w-auto">Submit for approval</button></div>
        </form>
      </Container>
    </>
  );
}
