import Link from "next/link";
import { submitFeedbackAction } from "@/actions/feedback";
import { getUser } from "@/lib/auth";
import { Check, Container, Field, Flash, PageHeader, Select, TextArea } from "@/components/ui";

export const metadata = { title: "Complaints & Suggestions" };

export default async function Feedback({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const q = await searchParams;
  const user = await getUser();
  return (
    <>
      <PageHeader title="Complaints & Suggestions" sub="Tell the Council what's working and what isn't. You can stay anonymous." />
      <Container className="max-w-2xl">
        <Flash {...q} />
        <form action={submitFeedbackAction} className="card space-y-4">
          <Select label="Type" name="type" options={[["COMPLAINT", "Complaint"], ["SUGGESTION", "Suggestion"], ["WELFARE", "Student welfare concern"]]} />
          <Field label="Subject" name="subject" required />
          <TextArea label="Details" name="body" rows={6} required />
          {user ? <Check name="anonymous" label="Submit anonymously (your account will not be linked)" /> : <p className="text-sm text-slate-500">You're not logged in, so this will be submitted anonymously.</p>}
          <Check name="confidential" label="Mark as confidential (only authorised welfare staff can read it). Welfare concerns are always confidential." />
          <button className="btn">Submit</button>
        </form>
        <p className="mt-4 text-sm">Already submitted? <Link href="/feedback/track" className="text-must-600 underline">Track your reference number</Link>.</p>
      </Container>
    </>
  );
}
