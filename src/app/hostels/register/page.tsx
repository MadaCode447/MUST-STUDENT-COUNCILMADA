import Link from "next/link";
import { db } from "@/lib/db";
import { Container, PageHeader, Flash } from "@/components/ui";
import { submitPublicHostelRegistrationAction } from "@/actions/hostel-registration";

export const metadata = { title: "Register a Hostel | MUST SRC" };

export default async function PublicHostelRegistrationPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const sp = await searchParams;
  const settings = await db.hostelSettings.findUnique({ where: { id: "default" } });
  const open = !!settings?.registrationFeeEnabled && Number(settings.registrationFee) >= 500;
  return <>
    <PageHeader title="Register your hostel" sub="Apply for annual registration under the MUST SRC Hostel Assessment Scheme." />
    <Container>
      <div className="mx-auto max-w-3xl">
        <div className="mb-5"><Link href="/hostels" className="text-sm font-medium text-must-700 hover:underline">← Back to hostel directory</Link></div>
        <Flash error={sp.error} />
        {!open ? <section className="card p-6">
          <h2 className="text-lg font-semibold">Registration is not currently open</h2>
          <p className="mt-2 text-sm text-slate-600">The SRC has not opened paid hostel registration yet. Please check again later or contact the Student Representative Council.</p>
        </section> : <form action={submitPublicHostelRegistrationAction} className="card grid gap-5 p-5 md:p-7">
          <div className="rounded-xl border border-slate-200 p-4">
            <p className="text-sm text-slate-600">Annual registration fee</p>
            <p className="mt-1 text-2xl font-bold">MWK {Number(settings.registrationFee).toLocaleString()}</p>
            <p className="mt-1 text-xs text-slate-500">One fee per hostel for a 12-month registration cycle. Payment starts an application; it does not mean the hostel has been approved.</p>
          </div>
          <h2 className="text-lg font-semibold">Hostel information</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm font-medium">Hostel name<input required name="hostelName" minLength={3} maxLength={120} className="input mt-1 w-full"/></label>
            <label className="text-sm font-medium">Location / area<input required name="location" maxLength={160} placeholder="Area, town or village" className="input mt-1 w-full"/></label>
            <label className="text-sm font-medium">Minimum monthly rent (MWK)<input type="number" min="0" step="1" name="monthlyRentMin" className="input mt-1 w-full"/></label>
            <label className="text-sm font-medium">Maximum monthly rent (MWK)<input type="number" min="0" step="1" name="monthlyRentMax" className="input mt-1 w-full"/></label>
            <label className="text-sm font-medium">Distance from MUST (km)<input type="number" min="0" max="500" step="0.1" name="distanceKm" className="input mt-1 w-full"/></label>
            <label className="text-sm font-medium">Payment arrangements<input name="paymentArrangement" maxLength={500} placeholder="Monthly, termly, deposit..." className="input mt-1 w-full"/></label>
          </div>
          <label className="text-sm font-medium">Description<textarea name="description" maxLength={2500} rows={3} className="input mt-1 w-full"/></label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm font-medium">Room types (comma-separated)<input name="roomTypes" placeholder="Single, shared, self-contained" className="input mt-1 w-full"/></label>
            <label className="text-sm font-medium">Facilities (comma-separated)<input name="facilities" placeholder="Kitchen, laundry, study area" className="input mt-1 w-full"/></label>
            {(["waterAvailable","electricityAvailable","internetAvailable"] as const).map((field) => <label key={field} className="text-sm font-medium">{field === "waterAvailable" ? "Water" : field === "electricityAvailable" ? "Electricity" : "Internet"}<select name={field} defaultValue="" className="input mt-1 w-full"><option value="">Not yet stated</option><option value="yes">Available</option><option value="no">Not available</option></select></label>)}
          </div>
          <label className="text-sm font-medium">Security information<textarea name="securityDetails" maxLength={1200} rows={2} className="input mt-1 w-full"/></label>
          <label className="text-sm font-medium">Sanitation information<textarea name="sanitationDetails" maxLength={1200} rows={2} className="input mt-1 w-full"/></label>
          <div className="border-t border-slate-200 pt-4">
            <h2 className="font-semibold">Landlord / responsible contact</h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <label className="text-sm font-medium">Full name<input required name="landlordName" maxLength={120} className="input mt-1 w-full"/></label>
              <label className="text-sm font-medium">Phone number<input required name="landlordPhone" maxLength={40} className="input mt-1 w-full"/></label>
              <label className="text-sm font-medium sm:col-span-2">Email address<input required type="email" name="landlordEmail" maxLength={254} className="input mt-1 w-full"/></label>
            </div>
          </div>
          <div className="rounded-xl bg-slate-50 p-4 text-sm text-slate-600">
            After payment, SRC officers must review the application and conduct an inspection. Payment alone does not certify, approve or recommend a hostel. Landlords remain responsible for meeting applicable legal and safety obligations.
          </div>
          <label className="flex items-start gap-2 text-sm"><input required type="checkbox" name="acceptTerms" className="mt-1"/><span>I confirm that the information is accurate and understand that payment is only an application fee, not an approval or safety guarantee.</span></label>
          <button className="w-fit rounded-lg bg-must-600 px-5 py-3 font-semibold text-white">Continue to PayChangu</button>
        </form>}
      </div>
    </Container>
  </>;
}
