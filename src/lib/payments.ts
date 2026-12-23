import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Real payment integration with PayChangu (Malawi aggregator covering Airtel Money, TNM Mpamba, cards and
 * bank options). NOTHING here simulates success: a donation becomes CONFIRMED only after the webhook
 * signature checks out AND the gateway's verify endpoint confirms status + amount.
 *
 * !! Endpoint paths / header names below follow PayChangu's public docs as best known when this was written
 * !! and have NOT been exercised against a live account. Check https://developer.paychangu.com before go-live.
 *
 * To use a different provider (e.g. direct Airtel/TNM APIs), implement the same three functions.
 */
const BASE = "https://api.paychangu.com";

export const paymentsConfigured = () => !!(process.env.PAYCHANGU_SECRET_KEY && process.env.PAYCHANGU_WEBHOOK_SECRET);

type InitInput = { txRef: string; amount: number; email?: string; name?: string; title: string; callbackUrl?: string; returnUrl?: string; description?: string };

export async function initiatePayment(i: InitInput): Promise<{ checkoutUrl: string }> {
  const app = process.env.APP_URL!;
  const res = await fetch(`${BASE}/payment`, {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.PAYCHANGU_SECRET_KEY}`, "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({
      amount: i.amount, currency: "MWK", tx_ref: i.txRef,
      email: i.email, first_name: i.name?.split(" ")[0], last_name: i.name?.split(" ").slice(1).join(" ") || undefined,
      callback_url: i.callbackUrl ?? `${app}/api/payments/webhook`, return_url: i.returnUrl ?? `${app}/fundraising/thanks?tx=${i.txRef}`,
      customization: { title: i.title.slice(0, 60), description: i.description ?? "MUST Student Council donation" },
    }),
  });
  const json = await res.json().catch(() => null);
  const url = json?.data?.checkout_url;
  if (!res.ok || !url) throw new Error("The payment provider rejected the request.");
  return { checkoutUrl: url };
}

export function verifyWebhookSignature(rawBody: string, signature: string | null) {
  if (!signature || !process.env.PAYCHANGU_WEBHOOK_SECRET) return false;
  const expected = createHmac("sha256", process.env.PAYCHANGU_WEBHOOK_SECRET).update(rawBody).digest("hex");
  const a = Buffer.from(expected), b = Buffer.from(signature);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Ask the gateway directly (never trust the webhook body alone). */
export async function verifyPayment(txRef: string): Promise<{ paid: boolean; amount: number; currency: string; providerRef?: string }> {
  const res = await fetch(`${BASE}/verify-payment/${encodeURIComponent(txRef)}`, {
    headers: { Authorization: `Bearer ${process.env.PAYCHANGU_SECRET_KEY}`, Accept: "application/json" },
    cache: "no-store",
  });
  const json = await res.json().catch(() => null);
  const d = json?.data;
  return {
    paid: res.ok && d?.status === "success",
    amount: Number(d?.amount ?? 0),
    currency: String(d?.currency ?? ""),
    providerRef: d?.reference ?? d?.charge_id,
  };
}
