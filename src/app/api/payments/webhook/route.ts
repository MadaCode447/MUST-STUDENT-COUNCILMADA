import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { verifyPayment, verifyWebhookSignature } from "@/lib/payments";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const raw = await req.text();
  // Header is "Signature" per PayChangu's docs (header lookup is case-insensitive).
  if (!verifyWebhookSignature(raw, req.headers.get("signature"))) return NextResponse.json({ error: "bad signature" }, { status: 401 });

  let body: Record<string, unknown>;
  try { body = JSON.parse(raw) ?? {}; } catch { return NextResponse.json({ error: "bad payload" }, { status: 400 }); }

  // Log field names only (never values) so the first Test Mode payment shows the real payload shape.
  console.info("[paychangu webhook] fields:", Object.keys(body).join(","));

  // PayChangu's docs send `reference`. Accept our own `tx_ref` too, in case it is echoed back.
  const refs = [body.tx_ref, body.reference].filter((x): x is string => typeof x === "string" && x.length > 0);
  if (refs.length === 0) return NextResponse.json({ error: "bad payload" }, { status: 400 });

  const donation = await db.donation.findFirst({ where: { OR: refs.flatMap((r) => [{ txRef: r }, { providerRef: r }]) } });
  if (donation) {
    if (donation.status === "CONFIRMED") return NextResponse.json({ ok: true });
    const v = await verifyPayment(donation.txRef);
    if (v.paid && v.currency === donation.currency && v.amount === Number(donation.amount)) {
      await db.donation.update({ where: { id: donation.id }, data: { status: "CONFIRMED", confirmedAt: new Date(), providerRef: v.providerRef } });
      await audit(null, "DONATION_CONFIRMED", "Donation", donation.id);
    } else if (!v.paid) await db.donation.update({ where: { id: donation.id }, data: { status: "FAILED" } });
    else await audit(null, "DONATION_AMOUNT_MISMATCH", "Donation", donation.id);
    return NextResponse.json({ ok: true });
  }
  const hostelPayment = await db.hostelRegistrationPayment.findFirst({ where: { OR: refs.flatMap((r) => [{ txRef: r }, { providerRef: r }]) } });
  if (!hostelPayment || hostelPayment.status === "PAID") return NextResponse.json({ ok: true });
  const v = await verifyPayment(hostelPayment.txRef);
  if (v.paid && v.currency === hostelPayment.currency && v.amount === Number(hostelPayment.amount)) {
    await db.hostelRegistrationPayment.update({ where: { id: hostelPayment.id }, data: { status: "PAID", paidAt: new Date(), providerRef: v.providerRef } });
    await audit(null, "HOSTEL_REGISTRATION_FEE_PAID", "HostelRegistrationPayment", hostelPayment.id);
  } else if (!v.paid) await db.hostelRegistrationPayment.update({ where: { id: hostelPayment.id }, data: { status: "FAILED" } });
  else await audit(null, "HOSTEL_REGISTRATION_FEE_AMOUNT_MISMATCH", "HostelRegistrationPayment", hostelPayment.id);
  return NextResponse.json({ ok: true });
}

// PayChangu sends the donor's browser back to callback_url after paying (a GET with ?tx_ref=...).
// That address only accepts the server POST, so forward the browser to the thanks page instead.
// The page reads the status from our database, never from this URL.
export async function GET(req: Request) {
  const url = new URL(req.url);
  const tx = url.searchParams.get("tx_ref") ?? url.searchParams.get("reference") ?? url.searchParams.get("tx") ?? "";
  const dest = new URL(tx.startsWith("MUST-HOSTEL-") ? "/hostels/registration/thanks" : "/fundraising/thanks", url.origin);
  if (tx) dest.searchParams.set("tx", tx);
  return NextResponse.redirect(dest, 303);
}
