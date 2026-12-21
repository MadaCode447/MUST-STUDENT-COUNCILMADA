"use server";

import { z } from "zod";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { notifyUsers } from "@/lib/notify";
import { go } from "@/lib/utils";

const s = (fd: FormData, key: string) => String(fd.get(key) ?? "").trim();
const nullable = (value: string) => value || null;

const hostelSchema = z.object({
  name: z.string().min(3).max(120),
  description: z.string().max(2500),
  location: z.string().min(2).max(160),
  distanceKm: z.number().finite().min(0).max(500).nullable(),
  contactName: z.string().max(120),
  contactPhone: z.string().max(40),
  contactEmail: z.string().email().or(z.literal("")),
  monthlyRentMin: z.number().finite().min(0).nullable(),
  monthlyRentMax: z.number().finite().min(0).nullable(),
  paymentArrangement: z.string().max(500),
  roomTypes: z.array(z.string().min(1).max(80)).max(20),
  facilities: z.array(z.string().min(1).max(80)).max(40),
  waterAvailable: z.boolean().nullable(),
  electricityAvailable: z.boolean().nullable(),
  internetAvailable: z.boolean().nullable(),
  securityDetails: z.string().max(1200),
  sanitationDetails: z.string().max(1200),
});

function optionalNumber(fd: FormData, key: string) {
  const raw = s(fd, key);
  return raw === "" ? null : Number(raw);
}
function triState(fd: FormData, key: string): boolean | null {
  const raw = s(fd, key);
  return raw === "yes" ? true : raw === "no" ? false : null;
}

export async function registerHostelAction(fd: FormData) {
  const user = await requirePermission("hostel.register");
  const parsed = hostelSchema.safeParse({
    name: s(fd, "name"), description: s(fd, "description"), location: s(fd, "location"),
    distanceKm: optionalNumber(fd, "distanceKm"),
    contactName: s(fd, "contactName"), contactPhone: s(fd, "contactPhone"), contactEmail: s(fd, "contactEmail"),
    monthlyRentMin: optionalNumber(fd, "monthlyRentMin"), monthlyRentMax: optionalNumber(fd, "monthlyRentMax"),
    paymentArrangement: s(fd, "paymentArrangement"),
    roomTypes: fd.getAll("roomTypes").map(String), facilities: fd.getAll("facilities").map(String),
    waterAvailable: triState(fd, "waterAvailable"), electricityAvailable: triState(fd, "electricityAvailable"),
    internetAvailable: triState(fd, "internetAvailable"), securityDetails: s(fd, "securityDetails"),
    sanitationDetails: s(fd, "sanitationDetails"),
  });
  if (!parsed.success) go("/admin/hostels", { error: parsed.error.issues[0]?.message ?? "Check the hostel details." });
  const d = parsed.data;
  if (d.monthlyRentMin !== null && d.monthlyRentMax !== null && d.monthlyRentMax < d.monthlyRentMin) {
    go("/admin/hostels", { error: "Maximum rent cannot be lower than minimum rent." });
  }
  const hostel = await db.hostel.create({
    data: {
      ...d,
      contactName: nullable(d.contactName), contactPhone: nullable(d.contactPhone),
      contactEmail: nullable(d.contactEmail), submittedById: user.id,
      status: "PENDING_VERIFICATION", contactApproved: false,
    },
  });
  await audit(user.id, "HOSTEL_REGISTERED", "Hostel", hostel.id, { name: hostel.name, location: hostel.location });
  const reviewers = await db.user.findMany({ where: { isActive: true, role: "SUPER_ADMIN" }, select: { id: true } });
  await notifyUsers(reviewers.map((r) => r.id), {
    title: "Hostel submitted for verification",
    body: "A hostel registration is awaiting review in the SRC Hostel Assessment dashboard.",
    link: "/admin/hostels",
  }).catch(() => {});
  go("/admin/hostels", { ok: "Hostel submitted. It will not appear publicly until it has been reviewed and published." });
}

export async function publishHostelAction(fd: FormData) {
  const user = await requirePermission("hostel.publish");
  const id = s(fd, "id");
  const hostel = await db.hostel.findUnique({ where: { id } });
  if (!hostel) go("/admin/hostels", { error: "Hostel not found." });
  if (hostel.status === "SUSPENDED" || hostel.status === "ARCHIVED") go("/admin/hostels", { error: "A suspended or archived hostel cannot be published." });
  await db.hostel.update({ where: { id }, data: { status: "ACTIVE" } });
  await audit(user.id, "HOSTEL_PUBLISHED", "Hostel", id, { previousStatus: hostel.status });
  go("/admin/hostels", { ok: "Hostel is now visible in the public directory." });
}
