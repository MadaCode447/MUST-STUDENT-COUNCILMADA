import Link from "next/link";
import { db } from "@/lib/db";
import { Container, PageHeader } from "@/components/ui";

export const dynamic = "force-dynamic";
export const metadata = { title: "Hostel Registration Payment | MUST SRC" };

export default async function HostelRegistrationThanks({ searchParams }: { searchParams: Promise<{ tx?: string }> }) {
  const { tx = "" } = await searchParams;
  const payment = tx ? await db.hostelRegistrationPayment.findUnique({ where: { txRef: tx }, include: { hostel: true } }) : null;
  return <>
    <PageHeader title="Hostel registration payment" sub="Payment confirmation and application status."/>
    <Container>
      <section className="mx-auto max-w-2xl card p-6">
        {!payment ? <>
          <h2 className="text-lg font-semibold">We could not find this payment reference</h2>
          <p className="mt-2 text-sm text-slate-600">Check the reference in your PayChangu confirmation or contact the SRC.</p>
        </> : <>
          <h2 className="text-lg font-semibold">{payment.status === "PAID" ? "Payment confirmed" : payment.status === "FAILED" ? "Payment not confirmed" : "Payment is being verified"}</h2>
          <p className="mt-2 text-sm text-slate-600">Hostel: {payment.hostel.name}</p>
          <p className="mt-1 text-sm text-slate-600">Amount: MWK {Number(payment.amount).toLocaleString()}</p>
          <p className="mt-1 text-sm text-slate-600">Payment reference: {payment.txRef}</p>
          <p className="mt-3 text-sm">{payment.status === "PAID" ? "Your application has been received. The SRC must still review the information and arrange a physical inspection before any approval." : payment.status === "FAILED" ? "We have not confirmed this payment. Please contact the SRC with your payment reference before trying again." : "The payment provider has returned you to the website, but the server has not yet confirmed payment. This page checks the server-side record; refresh after a short while."}</p>
        </>}
        <Link href="/hostels" className="mt-5 inline-flex font-semibold text-must-700 hover:underline">Return to hostel directory</Link>
      </section>
    </Container>
  </>;
}
