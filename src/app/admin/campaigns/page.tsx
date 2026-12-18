import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { addCampaignUpdateAction, deleteCampaignAction, recordManualDonationAction, saveCampaignAction } from "@/actions/admin";
import { Check, Field, FileField, Flash, Select, TextArea } from "@/components/ui";
import { fmtDateTime, mwk, toLocalInput } from "@/lib/utils";

export default async function AdminCampaigns({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const q = await searchParams;
  const me = await requirePermission("campaigns.manage");
  const campaigns = await db.campaign.findMany({ orderBy: { createdAt: "desc" }, include: { _count: { select: { donations: true } } } });
  const donations = can(me.role, "donations.view")
    ? await db.donation.findMany({ where: { status: "CONFIRMED" }, orderBy: { confirmedAt: "desc" }, take: 100, include: { campaign: { select: { title: true } } } })
    : [];
  const form = (c?: (typeof campaigns)[number]) => (
    <form action={saveCampaignAction} className="mt-3 grid gap-3 md:grid-cols-2">
      {c && <input type="hidden" name="id" value={c.id} />}
      <Field label="Title" name="title" defaultValue={c?.title} required />
      <Field label="Target (MWK)" name="target" type="number" defaultValue={c ? Number(c.target) : undefined} required />
      <Field label="Deadline" name="deadline" type="datetime-local" defaultValue={c && toLocalInput(c.deadline)} required />
      <Select label="Status" name="status" defaultValue={c?.status ?? "DRAFT"} options={[["DRAFT", "Draft"], ["ACTIVE", "Active"], ["CLOSED", "Closed"]]} />
      <div className="md:col-span-2"><TextArea label="Objective" name="objective" defaultValue={c?.objective} required rows={3} /></div>
      <div className="md:col-span-2"><TextArea label="Why the funds are needed" name="reason" defaultValue={c?.reason} required rows={3} /></div>
      <FileField label="Cover image" name="cover" /><div className="self-end"><button className="btn">Save</button></div>
    </form>
  );
  return (
    <>
      <h1 className="text-2xl font-bold">Fundraising</h1>
      <Flash {...q} />
      <details className="card mt-4"><summary className="cursor-pointer font-semibold">+ New campaign</summary>{form()}</details>
      <div className="mt-6 space-y-3">
        {campaigns.map((c) => (
          <div key={c.id} className="card"><p className="font-semibold">{c.title} <span className="badge">{c.status.toLowerCase()}</span></p><p className="text-sm text-slate-500">Target {mwk(Number(c.target))}</p>
            <details className="mt-2"><summary className="cursor-pointer text-sm text-must-600">Edit</summary>{form(c)}</details>
            {c._count.donations === 0 ? (
              <details className="mt-2">
                <summary className="cursor-pointer text-sm text-red-600">Delete empty test campaign</summary>
                <div className="mt-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
                  <p>This permanently deletes this campaign and its updates. This option is available only because no donation records exist.</p>
                  <form action={deleteCampaignAction} className="mt-3">
                    <input type="hidden" name="id" value={c.id} />
                    <button className="btn btn-sm bg-red-700 text-white hover:bg-red-800">Permanently delete campaign</button>
                  </form>
                </div>
              </details>
            ) : (
              <p className="mt-2 text-xs text-slate-500">{c._count.donations} donation record(s) — deletion disabled; close the campaign to retain its financial history.</p>
            )}
            <details className="mt-1"><summary className="cursor-pointer text-sm text-must-600">Post update to donors</summary>
              <form action={addCampaignUpdateAction} className="mt-2 space-y-2"><input type="hidden" name="campaignId" value={c.id} /><Field label="Title" name="title" required /><TextArea label="Message" name="body" required rows={3} /><button className="btn btn-sm">Post</button></form></details>
            {can(me.role, "finance.manage") && <details className="mt-1"><summary className="cursor-pointer text-sm text-must-600">Record bank/cash donation received offline</summary>
              <form action={recordManualDonationAction} className="mt-2 grid gap-2 md:grid-cols-2"><input type="hidden" name="campaignId" value={c.id} />
                <Field label="Amount (MWK)" name="amount" type="number" required /><Select label="Channel" name="channel" options={[["BANK", "Bank deposit"], ["CASH", "Cash"]]} />
                <Field label="Donor name" name="donorName" /><Field label="Bank reference / receipt no." name="reference" />
                <Check name="anonymous" label="Anonymous" /><Check name="consent" label="Donor consents to be named" /><div><button className="btn btn-sm">Record</button></div></form></details>}
          </div>))}
      </div>
      {donations.length > 0 && (
        <section className="card mt-8 overflow-x-auto !p-0"><h2 className="p-4 font-semibold">Verified donations (latest 100)</h2>
          <table className="w-full"><thead><tr><th className="th">Date</th><th className="th">Campaign</th><th className="th">Donor</th><th className="th">Amount</th><th className="th">Channel</th></tr></thead><tbody>
            {donations.map((d) => <tr key={d.id} className="border-t border-slate-100"><td className="td">{fmtDateTime(d.confirmedAt!)}</td><td className="td">{d.campaign.title}</td><td className="td">{d.isAnonymous ? "Anonymous" : d.donorName ?? "—"}</td><td className="td">{mwk(Number(d.amount))}</td><td className="td text-xs">{d.channel}</td></tr>)}</tbody></table></section>
      )}
    </>
  );
}
