import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { verifyPayment, verifyWebhookSignature } from "@/lib/payments";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const raw = await req.text();
  // Header name per provider docs: confirm before go-live.
  if (!verifyWebhookSignature(raw, req.headers.get("signature"))) return NextResponse.json({ error: "bad signature" }, { status: 401 });

  let txRef: string | undefined;
  try { txRef = JSON.parse(raw)?.tx_ref; } catch { /* ignore */ }
  if (!txRef) return NextResponse.json({ error: "bad payload" }, { status: 400 });

  const donation = await db.donation.findUnique({ where: { txRef } });
  if (!donation) return NextResponse.json({ ok: true }); // unknown ref: acknowledge so the provider stops retrying
  if (donation.status === "CONFIRMED") return NextResponse.json({ ok: true }); // idempotent

  // Never trust the webhook body: ask the gateway directly and compare amount/currency.
  const v = await verifyPayment(txRef);
  if (v.paid && v.currency === donation.currency && v.amount === Number(donation.amount)) {
    await db.donation.update({ where: { txRef }, data: { status: "CONFIRMED", confirmedAt: new Date(), providerRef: v.providerRef } });
    await audit(null, "DONATION_CONFIRMED", "Donation", donation.id);
  } else if (!v.paid) {
    await db.donation.update({ where: { txRef }, data: { status: "FAILED" } });
  } else {
    await audit(null, "DONATION_AMOUNT_MISMATCH", "Donation", donation.id);
  }
  return NextResponse.json({ ok: true });
}
