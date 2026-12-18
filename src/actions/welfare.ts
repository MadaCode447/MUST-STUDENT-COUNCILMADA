"use server";
import { z } from "zod";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { clientIp, requireUser } from "@/lib/auth";
import { notifyUsers } from "@/lib/notify";
import { rateLimit } from "@/lib/rate-limit";
import { fileFrom, uploadFile } from "@/lib/storage";
import { go } from "@/lib/utils";
import {
  CLOSED_REPORT_STATUSES, HALLS, OFF_CAMPUS_CATEGORIES, OFF_CAMPUS_TYPES, ON_CAMPUS_CATEGORIES, REQUEST_TYPES,
  ROOMS_PER_HALL, parseDay,
} from "@/lib/welfare";

const s = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const HOUR = 3600_000;
const DAY = 24 * HOUR;

/** Next reference such as MUST-WEL-2026-0001. A per-year counter row is incremented atomically. */
async function nextReference(prefix: "WEL" | "ACC") {
  const year = new Date().getFullYear();
  const id = `${prefix}-${year}`;
  for (let attempt = 0; ; attempt++) {
    try {
      const c = await db.welfareCounter.upsert({ where: { id }, create: { id, value: 1 }, update: { value: { increment: 1 } } });
      return `MUST-${prefix}-${year}-${String(c.value).padStart(4, "0")}`;
    } catch (e) {
      if (attempt >= 2) throw e; // two requests created the counter row at once: try again
    }
  }
}

/** Photo or PDF. Returns the stored link, or null when nothing was chosen. Throws a readable error otherwise. */
async function evidence(fd: FormData, field: string): Promise<string | null> {
  const f = fileFrom(fd, field);
  if (!f || f.size === 0) return null;
  return uploadFile(f, f.type === "application/pdf" ? "document" : "image");
}

/** Tell the welfare team about something urgent. Never includes any details of the case. */
async function alertWelfareTeam(title: string, link: string) {
  const team = await db.user.findMany({ where: { role: { in: ["WELFARE_OFFICER", "SUPER_ADMIN"] }, isActive: true }, select: { id: true } });
  await notifyUsers(team.map((t) => t.id), { title, body: "Open the welfare dashboard to review it.", link }).catch(() => {});
}

// ───────────── Report an accommodation problem (on or off campus) ─────────────
async function createReport(area: "ON_CAMPUS" | "OFF_CAMPUS", fd: FormData) {
  const user = await requireUser();
  const back = `/welfare/report/${area === "ON_CAMPUS" ? "on-campus" : "off-campus"}`;

  if (s(fd, "website")) go("/welfare", { ok: "Thank you. Your report has been received." }); // honeypot: bots fill it, people never see it
  const ip = await clientIp();
  if (!rateLimit(`wel:u:${user.id}`, 6, HOUR) || !rateLimit(`wel:ip:${ip}`, 20, HOUR)) {
    go(back, { error: "You have sent several reports recently. Please try again in a while." });
  }

  const common = z.object({
    category: z.string().min(1, "Choose a problem category."),
    description: z.string().trim().min(15, "Please describe the problem in at least 15 characters.").max(2000, "Keep the description under 2000 characters."),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose the date the problem occurred."),
  }).safeParse({ category: s(fd, "category"), description: s(fd, "description"), date: s(fd, "date") });
  if (!common.success) go(back, { error: common.error.issues[0].message });
  const d = common.data;

  const categories = area === "ON_CAMPUS" ? ON_CAMPUS_CATEGORIES : OFF_CAMPUS_CATEGORIES;
  if (!categories.some(([code]) => code === d.category)) go(back, { error: "Choose a problem category from the list." });

  let hall: number | null = null;
  let room: number | null = null;
  let location: string | null = null;
  let accommodationType: string | null = null;
  if (area === "ON_CAMPUS") {
    hall = Number(s(fd, "hall"));
    room = Number(s(fd, "room"));
    if (!Number.isInteger(hall) || hall < 1 || hall > HALLS) go(back, { error: `Choose your hall (Hall 1 to Hall ${HALLS}).` });
    if (!Number.isInteger(room) || room < 1 || room > ROOMS_PER_HALL) go(back, { error: `Choose your room (Room 1 to Room ${ROOMS_PER_HALL}).` });
  } else {
    location = s(fd, "location");
    if (location.length < 2 || location.length > 120) go(back, { error: "Tell us the general area where you live (2 to 120 characters). A full address is not needed." });
    accommodationType = s(fd, "accommodationType");
    if (!OFF_CAMPUS_TYPES.includes(accommodationType)) go(back, { error: "Choose your type of accommodation." });
  }

  const when = parseDay(d.date);
  if (Number.isNaN(when.getTime())) go(back, { error: "Choose a valid date." });
  if (when.getTime() > Date.now() + DAY) go(back, { error: "The date cannot be in the future." });
  if (when.getTime() < Date.now() - 2 * 365 * DAY) go(back, { error: "That date is more than two years ago. Please check it." });

  // Do not allow the same open problem to be reported twice in a day
  const dup = await db.welfareReport.findFirst({
    where: { reporterId: user.id, area, category: d.category, hall, room, location, status: { notIn: ["RESOLVED", "CLOSED"] }, createdAt: { gt: new Date(Date.now() - DAY) } },
  });
  if (dup) go(`/welfare/reports/${dup.id}`, { error: `You already reported this problem recently (${dup.reference}). You can add more information to it here.` });

  let evidenceUrl: string | null = null;
  try {
    evidenceUrl = await evidence(fd, "evidence");
  } catch (e) {
    go(back, { error: (e as Error).message });
  }

  const confidential = fd.get("confidential") === "on";
  const urgent = area === "OFF_CAMPUS" && fd.get("urgent") === "on";
  const reference = await nextReference("WEL");
  const report = await db.welfareReport.create({
    data: {
      reference, area, category: d.category, hall, room, location, accommodationType, description: d.description,
      occurredOn: when, evidenceUrl, confidential, urgent, reporterId: user.id,
      updates: { create: { authorId: user.id, authorIsStaff: false, kind: "CREATED", message: "Report submitted.", toStatus: "SUBMITTED" } },
    },
  });
  await audit(user.id, "WELFARE_REPORT_SUBMITTED", "WelfareReport", report.id, { reference, area, category: d.category, confidential, urgent });
  await notifyUsers([user.id], { title: "Report received", body: `Your report ${reference} was received. You can follow its progress at any time.`, link: `/welfare/reports/${report.id}` }).catch(() => {});
  if (urgent) await alertWelfareTeam(`Urgent welfare report ${reference}`, `/admin/welfare/${report.id}`);
  go(`/welfare/reports/${report.id}`, { ok: `Report submitted. Your reference number is ${reference}. Keep it for follow-ups.` });
}

export async function submitOnCampusReportAction(fd: FormData) {
  await createReport("ON_CAMPUS", fd);
}

export async function submitOffCampusReportAction(fd: FormData) {
  await createReport("OFF_CAMPUS", fd);
}

// ───────────── Student adds information to their own report ─────────────
export async function addReportInfoAction(fd: FormData) {
  const user = await requireUser();
  const id = s(fd, "id");
  const back = `/welfare/reports/${id}`;
  const report = await db.welfareReport.findFirst({ where: { id, reporterId: user.id } }); // students only ever reach their own reports
  if (!report) go("/welfare", { error: "That report was not found." });
  if (CLOSED_REPORT_STATUSES.includes(report.status)) go(back, { error: "This report is closed. Please submit a new report if the problem continues." });
  if (!rateLimit(`wel:info:${user.id}`, 10, HOUR)) go(back, { error: "Too many messages. Please try again later." });

  const message = s(fd, "message");
  if (message.length < 5) go(back, { error: "Please write a little more." });
  if (message.length > 2000) go(back, { error: "Keep the message under 2000 characters." });
  let attachmentUrl: string | null = null;
  try {
    attachmentUrl = await evidence(fd, "evidence");
  } catch (e) {
    go(back, { error: (e as Error).message });
  }

  await db.welfareUpdate.create({ data: { reportId: id, authorId: user.id, authorIsStaff: false, kind: "STUDENT_INFO", message, attachmentUrl } });
  await audit(user.id, "WELFARE_INFO_ADDED", "WelfareReport", id, { reference: report.reference });
  if (report.assignedToId) {
    await notifyUsers([report.assignedToId], { title: `New information on ${report.reference}`, body: "The student added information to a report assigned to you.", link: `/admin/welfare/${id}` }).catch(() => {});
  }
  go(back, { ok: "Your information was added." });
}

// ───────────── Request on-campus accommodation ─────────────
const requestSchema = z.object({
  requestType: z.enum(REQUEST_TYPES, { errorMap: () => ({ message: "Choose what kind of request this is." }) }),
  programme: z.string().trim().min(2, "Enter your programme.").max(120, "Programme is too long."),
  yearOfStudy: z.coerce.number().int().min(1, "Choose your year of study.").max(8, "Choose your year of study."),
  currentSituation: z.string().refine((v) => OFF_CAMPUS_TYPES.includes(v), "Choose your current accommodation situation."),
  location: z.string().trim().min(2, "Tell us the general area where you stay.").max(120, "The area is too long."),
  reason: z.string().trim().min(30, "Please explain your reason in at least 30 characters.").max(2000, "Keep the reason under 2000 characters."),
});

export async function submitAccommodationRequestAction(fd: FormData) {
  const user = await requireUser();
  const back = "/welfare/accommodation/request";
  if (!user.studentVerified || !user.regNumber) {
    go(back, { error: "Your student ID must be verified before you can request accommodation. Contact the Student Council to have your registration number verified." });
  }
  if (!rateLimit(`acc:${user.id}`, 3, DAY)) go(back, { error: "You have sent several requests today. Please try again tomorrow." });

  const p = requestSchema.safeParse({
    requestType: s(fd, "requestType"), programme: s(fd, "programme"), yearOfStudy: s(fd, "yearOfStudy"),
    currentSituation: s(fd, "currentSituation"), location: s(fd, "location"), reason: s(fd, "reason"),
  });
  if (!p.success) go(back, { error: p.error.issues[0].message });

  const open = await db.accommodationRequest.findFirst({ where: { studentId: user.id, status: { in: ["PENDING", "UNDER_REVIEW", "WAITLISTED"] } } });
  if (open) go(`/welfare/accommodation/${open.id}`, { error: `You already have an open request (${open.reference}). You can add information to it here.` });

  let documentUrl: string | null = null;
  try {
    documentUrl = await evidence(fd, "document");
  } catch (e) {
    go(back, { error: (e as Error).message });
  }

  const urgent = fd.get("urgent") === "on";
  const reference = await nextReference("ACC");
  const request = await db.accommodationRequest.create({
    data: {
      reference, studentId: user.id, requestType: p.data.requestType, programme: p.data.programme, yearOfStudy: p.data.yearOfStudy,
      currentSituation: p.data.currentSituation, location: p.data.location, reason: p.data.reason, urgent, documentUrl,
      updates: { create: { authorId: user.id, authorIsStaff: false, kind: "CREATED", message: "Request submitted.", toStatus: "PENDING" } },
    },
  });
  await audit(user.id, "ACCOMMODATION_REQUEST_SUBMITTED", "AccommodationRequest", request.id, { reference, type: p.data.requestType, urgent });
  await notifyUsers([user.id], {
    title: "Accommodation request received",
    body: `Your request ${reference} was received. It does not guarantee a room: allocation is decided by the university housing office.`,
    link: `/welfare/accommodation/${request.id}`,
  }).catch(() => {});
  if (urgent) await alertWelfareTeam(`Urgent accommodation request ${reference}`, `/admin/welfare/accommodation/${request.id}`);
  go(`/welfare/accommodation/${request.id}`, { ok: `Request submitted. Your reference number is ${reference}.` });
}

export async function addRequestInfoAction(fd: FormData) {
  const user = await requireUser();
  const id = s(fd, "id");
  const back = `/welfare/accommodation/${id}`;
  const request = await db.accommodationRequest.findFirst({ where: { id, studentId: user.id } });
  if (!request) go("/welfare", { error: "That request was not found." });
  if (!rateLimit(`acc:info:${user.id}`, 10, HOUR)) go(back, { error: "Too many messages. Please try again later." });

  const message = s(fd, "message");
  if (message.length < 5) go(back, { error: "Please write a little more." });
  if (message.length > 2000) go(back, { error: "Keep the message under 2000 characters." });
  let attachmentUrl: string | null = null;
  try {
    attachmentUrl = await evidence(fd, "evidence");
  } catch (e) {
    go(back, { error: (e as Error).message });
  }

  await db.welfareUpdate.create({ data: { requestId: id, authorId: user.id, authorIsStaff: false, kind: "STUDENT_INFO", message, attachmentUrl } });
  await audit(user.id, "ACCOMMODATION_INFO_ADDED", "AccommodationRequest", id, { reference: request.reference });
  go(back, { ok: "Your information was added to your request." });
}
