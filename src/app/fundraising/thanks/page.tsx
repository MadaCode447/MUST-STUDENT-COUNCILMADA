import Link from "next/link";
import { db } from "@/lib/db";
import { Container } from "@/components/ui";

export const metadata = { title: "Donation status" };

// Status comes from OUR database (updated only by the verified webhook), never from the URL.
export default async function Thanks({ searchParams }: { searchParams: Promise<{ tx?: string }> }) {
  const { tx } = await searchParams;
  const d = tx ? await db.donation.findUnique({ where: { txRef: tx }, include: { campaign: true } }) : null;
  const msg = !d ? "We couldn't find that donation." : d.status === "CONFIRMED" ? "Payment confirmed. Thank you for your support!" : d.status === "FAILED" ? "The payment did not go through. You have not been charged." : "We're waiting for confirmation from the payment provider. This can take a few minutes. Refresh this page shortly.";
  return (
    <Container className="max-w-md text-center"><div className="card"><h1 className="text-2xl font-bold">Donation status</h1><p className="mt-3">{msg}</p>
      <Link href={d ? `/fundraising/${d.campaign.slug}` : "/fundraising"} className="btn mt-4">Back to campaign</Link></div></Container>
  );
}
