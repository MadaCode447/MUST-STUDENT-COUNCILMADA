"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { clientIp, getUser } from "@/lib/auth";
import { initiatePayment, paymentsConfigured } from "@/lib/payments";
import { rateLimit } from "@/lib/rate-limit";
import { go, randomCode } from "@/lib/utils";

const MIN = 500; // MWK. Adjust to what the gateway allows.

const schema = z.object({
  campaignId: z.string(),
  amount: z.coerce.number().int().min(MIN, `Minimum donation is MWK ${MIN}`).max(50_000_000),
  donorName: z.string().trim().max(100).optional(),
  email: z.string().trim().email().optional().or(z.literal("")),
});

export async function donateAction(fd: FormData) {
  const p = schema.safeParse(Object.fromEntries(fd));
  const back = `/fundraising/${fd.get("slug")}`;
  if (!p.success) go(back, { error: p.error.issues[0].message });
  if (!paymentsConfigured()) go(back, { error: "Online payments are not enabled yet. Please check back soon." });
  if (!rateLimit(`don:${await clientIp()}`, 10, 3600_000)) go(back, { error: "Too many attempts. Try again later." });

  const campaign = await db.campaign.findUnique({ where: { id: p.data.campaignId } });
  if (!campaign || campaign.status !== "ACTIVE" || campaign.deadline < new Date()) go(back, { error: "This campaign is not accepting donations." });

  const user = await getUser();
  const txRef = `MUSTSC-${Date.now()}-${randomCode(6)}`;
  const anonymous = fd.get("anonymous") === "on";
  await db.donation.create({
    data: {
      campaignId: campaign.id, userId: user?.id, amount: p.data.amount, txRef, channel: "GATEWAY",
      isAnonymous: anonymous,
      donorName: anonymous ? null : p.data.donorName || user?.name || null,
      consentToAcknowledge: !anonymous && fd.get("consent") === "on",
    },
  });

  let url: string;
  try {
    ({ checkoutUrl: url } = await initiatePayment({
      txRef, amount: p.data.amount, email: p.data.email || user?.email, name: p.data.donorName || user?.name, title: campaign.title,
    }));
  } catch {
    await db.donation.update({ where: { txRef }, data: { status: "FAILED" } });
    go(back, { error: "Could not start the payment. You have not been charged." });
  }
  await audit(user?.id ?? null, "DONATION_INITIATED", "Donation", txRef);
  redirect(url);
}
