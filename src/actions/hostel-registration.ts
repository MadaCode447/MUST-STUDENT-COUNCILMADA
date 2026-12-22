"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { initiatePayment, paymentsConfigured } from "@/lib/payments";
import { rateLimit } from "@/lib/rate-limit";
import { clientIp } from "@/lib/auth";
import { randomCode } from "@/lib/utils";

const text = (fd: FormData, key: string) => String(fd.get(key) ?? "").trim();
const optionalNumber = (value: string) => value === "" ? null : Number(value);

const applicationSchema = z.object({
  hostelName: z.string().trim().min(3).max(120),
  location: z.string().trim().min(2).max(160),
  description: z.string().trim().max(2500),
  landlordName: z.string().trim().min(2).max(120),
  landlordPhone: z.string().trim().min(7).max(40),
  landlordEmail: z.string().trim().email(),
  monthlyRentMin: z.number().finite().min(0).nullable(),
  monthlyRentMax: z.number().finite().min(0).nullable(),
  distanceKm: z.number().finite().min(0).max(500).nullable(),
  paymentArrangement: z.string().max(500),
  roomTypes: z.array(z.string().min(1).max(80)).max(20),
  facilities: z.array(z.string().min(1).max(80)).max(40),
  waterAvailable: z.boolean().nullable(),
  electricityAvailable: z.boolean().nullable(),
  internetAvailable: z.boolean().nullable(),
  securityDetails: z.string().max(1200),
  sanitationDetails: z.string().max(1200),
});

function triState(fd: FormData, key: string): boolean | null {
  const v = text(fd, key);
  return v === "yes" ? true : v === "no" ? false : null;
}

export async function submitPublicHostelRegistrationAction(fd: FormData) {
  const back = "/hostels/register";
  if (!paymentsConfigured()) redirect(back + "?error=" + encodeURIComponent("Online payments are temporarily unavailable. Please contact the SRC."));
  if (!rateLimit(`hostel-reg:${await clientIp()}`, 5, 3600_000)) redirect(back + "?error=" + encodeURIComponent("Too many attempts. Please try again later."));
  if (fd.get("acceptTerms") !== "on") redirect(back + "?error=" + encodeURIComponent("Please confirm that you have read the registration terms."));

  const parsed = applicationSchema.safeParse({
    hostelName: text(fd, "hostelName"),
    location: text(fd, "location"),
    description: text(fd, "description"),
    landlordName: text(fd, "landlordName"),
    landlordPhone: text(fd, "landlordPhone"),
    landlordEmail: text(fd, "landlordEmail"),
    monthlyRentMin: optionalNumber(text(fd, "monthlyRentMin")),
    monthlyRentMax: optionalNumber(text(fd, "monthlyRentMax")),
    distanceKm: optionalNumber(text(fd, "distanceKm")),
    paymentArrangement: text(fd, "paymentArrangement"),
    roomTypes: text(fd, "roomTypes").split(",").map(v => v.trim()).filter(Boolean),
    facilities: text(fd, "facilities").split(",").map(v => v.trim()).filter(Boolean),
    waterAvailable: triState(fd, "waterAvailable"),
    electricityAvailable: triState(fd, "electricityAvailable"),
    internetAvailable: triState(fd, "internetAvailable"),
    securityDetails: text(fd, "securityDetails"),
    sanitationDetails: text(fd, "sanitationDetails"),
  });
  if (!parsed.success) redirect(back + "?error=" + encodeURIComponent(parsed.error.issues[0]?.message ?? "Please check the application details."));
  const d = parsed.data;
  if (d.monthlyRentMin !== null && d.monthlyRentMax !== null && d.monthlyRentMax < d.monthlyRentMin) {
    redirect(back + "?error=" + encodeURIComponent("Maximum rent cannot be lower than minimum rent."));
  }

  const settings = await db.hostelSettings.findUnique({ where: { id: "default" } });
  if (!settings?.registrationFeeEnabled || Number(settings.registrationFee) < 500) {
    redirect(back + "?error=" + encodeURIComponent("Online hostel registration is not currently open."));
  }
  const fee = Number(settings.registrationFee);
  const txRef = `MUST-HOSTEL-${Date.now()}-${randomCode(7)}`;

  const hostel = await db.hostel.create({
    data: {
      name: d.hostelName,
      location: d.location,
      description: d.description,
      contactName: d.landlordName,
      contactPhone: d.landlordPhone,
      contactEmail: d.landlordEmail,
      monthlyRentMin: d.monthlyRentMin,
      monthlyRentMax: d.monthlyRentMax,
      distanceKm: d.distanceKm,
      paymentArrangement: d.paymentArrangement,
      roomTypes: d.roomTypes,
      facilities: d.facilities,
      waterAvailable: d.waterAvailable,
      electricityAvailable: d.electricityAvailable,
      internetAvailable: d.internetAvailable,
      securityDetails: d.securityDetails,
      sanitationDetails: d.sanitationDetails,
      status: "PENDING_VERIFICATION",
      contactApproved: false,
    },
  });

  const payment = await db.hostelRegistrationPayment.create({
    data: { hostelId: hostel.id, amount: fee, currency: "MWK", txRef, status: "PENDING" },
  });

  try {
    const checkout = await initiatePayment({
      txRef,
      amount: fee,
      email: d.landlordEmail,
      name: d.landlordName,
      title: "MUST SRC Hostel Registration",
      description: "Annual hostel registration application fee",
      returnUrl: `${process.env.APP_URL}/hostels/registration/thanks?tx=${encodeURIComponent(txRef)}`,
    });
    await audit(null, "PUBLIC_HOSTEL_REGISTRATION_PAYMENT_STARTED", "HostelRegistrationPayment", payment.id, { hostelId: hostel.id });
    redirect(checkout.checkoutUrl);
  } catch (error) {
    // Next.js redirect throws; do not treat a successful redirect as a failed checkout.
    if (error && typeof error === "object" && "digest" in error && String((error as {digest?:unknown}).digest).startsWith("NEXT_REDIRECT")) throw error;
    await db.hostelRegistrationPayment.update({ where: { id: payment.id }, data: { status: "FAILED" } });
    redirect(back + "?error=" + encodeURIComponent("We could not start the payment. No registration fee has been confirmed. Please try again or contact the SRC."));
  }
}
