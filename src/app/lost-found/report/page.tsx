import Link from "next/link";
import { redirect } from "next/navigation";
import { submitLostFoundReportAction } from "@/actions/lost-found";
import { getUser } from "@/lib/auth";
import { Container, Field, FileField, Flash, PageHeader, Select, TextArea } from "@/components/ui";

export const metadata = { title: "Report an Item" };
const categories: [string,string][] = [["PHONE","Phone"],["LAPTOP","Laptop"],["WALLET","Wallet"],["ID_CARD","ID Card"],["STUDENT_ID","Student ID"],["BOOKS","Books"],["KEYS","Keys"],["BAGS","Bags"],["CLOTHING","Clothing"],["ELECTRONICS","Electronics"],["OTHER","Other"]];

export default async function ReportItem({ searchParams }: { searchParams: Promise<{ type?: string; ok?: string; error?: string }> }) {
  const user = await getUser();
  if (!user) redirect("/login?next=/lost-found/report");
  const sp = await searchParams;
  const type = sp.type === "FOUND" ? "FOUND" : "LOST";
  return <>
    <PageHeader title={type === "LOST" ? "Report a lost item" : "Report a found item"} sub="Provide accurate details so the right student can identify and recover the item." />
    <Container className="max-w-3xl">
      <Flash ok={sp.ok} error={sp.error} />
      <form action={submitLostFoundReportAction} encType="multipart/form-data" className="card grid gap-4 md:grid-cols-2">
        <input type="hidden" name="type" value={type} />
        <div className="md:col-span-2 flex flex-wrap gap-2"><Link className={type === "LOST" ? "btn btn-sm" : "btn btn-ghost btn-sm"} href="/lost-found/report?type=LOST">I lost something</Link><Link className={type === "FOUND" ? "btn btn-sm" : "btn btn-ghost btn-sm"} href="/lost-found/report?type=FOUND">I found something</Link></div>
        <Field label="Item name / title" name="title" required placeholder="e.g. Black HP laptop" />
        <Select label="Item category" name="category" options={categories} />
        <div className="md:col-span-2"><TextArea label="Description (colour, brand, identifying details)" name="description" rows={4} required /></div>
        <div className="md:col-span-2"><FileField label="Photo (optional, JPG / PNG / WebP, max 5 MB)" name="photo" /></div>
        <Field label={type === "LOST" ? "Where was it lost?" : "Where was it found?"} name="location" required placeholder="e.g. Library, lecture room, cafeteria" />
        <Field label={type === "LOST" ? "Date lost" : "Date found"} name="itemDate" type="date" required />
        {type === "FOUND" && <Select label="Where is the item now?" name="collectionStatus" options={[["WITH_FINDER","Still with me (the finder)"],["WITH_COUNCIL","Handed to Student Council"],["WITH_SECURITY","Handed to security office"]]} />}
        <Field label="Your name" name="reporterName" required defaultValue={user.name} />
        <Field label="Your contact (phone or email)" name="reporterContact" required defaultValue={user.phone || user.email} />
        <div className="md:col-span-2 rounded-xl bg-must-50 p-3 text-sm text-must-800">Your report will be checked by authorised Student Council staff before it appears publicly. Your contact details will remain private.</div>
        <div className="md:col-span-2 flex flex-wrap gap-3"><button className="btn">Submit report</button><Link href="/lost-found" className="btn btn-ghost">Cancel</Link></div>
      </form>
    </Container>
  </>;
}
