"use server";
import { z } from "zod";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { requirePermission } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { notifyUsers } from "@/lib/notify";
import { go } from "@/lib/utils";
import { ACC_STATUSES, ACC_STATUS_LABEL, HALLS, HOUSING_DISCLAIMER, ROOMS_PER_HALL, STATUS_LABEL, WELFARE_STATUSES } from "@/lib/welfare";

const s = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const opt = (fd: FormData, k: string) => s(fd, k) || null;

/** Loads a report and refuses if it is confidential and the officer is not cleared for confidential cases. */
async function loadReport(fd: FormData, perm: "welfare.manage") {
  const user = await requirePermission(perm);
  const id = s(fd, "id");
  const report = await db.welfareReport.findUnique({ where: { id } });
  if (!report) go("/admin/welfare", { error: "That report no longer exists." });
  if (report.confidential && !can(user.role, "welfare.confidential")) {
    go("/admin/welfare", { error: "That report is confidential and you are not cleared to handle it." });
  }
  return { user, report, back: `/admin/welfare/${id}` };
}

// ───────────── Complaint workflow ─────────────
export async function updateReportStatusAction(fd: FormData) {
  const { user, report, back } = await loadReport(fd, "welfare.manage");
  const status = s(fd, "status");
  if (!(WELFARE_STATUSES as readonly string[]).includes(status)) go(back, { error: "Choose a status." });
  const note = opt(fd, "note")?.slice(0, 1500) ?? null;
  if (status === report.status && !note) go(back, { error: "Nothing to update. Change the status or write a note." });

  const now = new Date();
  await db.$transaction([
    db.welfareReport.update({
      where: { id: report.id },
      data: { status: status as (typeof WELFARE_STATUSES)[number], resolvedAt: status === "RESOLVED" ? report.resolvedAt ?? now : status === "CLOSED" ? report.resolvedAt : null },
    }),
    db.welfareUpdate.create({
      data: {
        reportId: report.id, authorId: user.id, authorIsStaff: true, kind: status === report.status ? "RESPONSE" : "STATUS",
        message: note ?? `Status changed to ${STATUS_LABEL[status]}.`, fromStatus: report.status, toStatus: status, visibleToStudent: true,
      },
    }),
  ]);
  await audit(user.id, "WELFARE_STATUS_CHANGED", "WelfareReport", report.id, { reference: report.reference, from: report.status, to: status });
  // Notifications never repeat the details of the case
  await notifyUsers([report.reporterId], {
    title: `Update on ${report.reference}`,
    body: status === report.status ? "The Student Council added a response to your report." : `${STATUS_LABEL[status]}. Open your report to read the update.`,
    link: `/welfare/reports/${report.id}`,
  }).catch(() => {});
  go(back, { ok: "Report updated and the student was notified." });
}

export async function addReportNoteAction(fd: FormData) {
  const { user, report, back } = await loadReport(fd, "welfare.manage");
  const kind = s(fd, "kind");
  if (!["RESPONSE", "INFO_REQUEST", "NOTE"].includes(kind)) go(back, { error: "Choose the type of message." });
  const message = s(fd, "message");
  if (message.length < 3) go(back, { error: "Write a message first." });
  if (message.length > 2000) go(back, { error: "Keep the message under 2000 characters." });
  const visible = kind !== "NOTE";

  await db.welfareUpdate.create({ data: { reportId: report.id, authorId: user.id, authorIsStaff: true, kind, message, visibleToStudent: visible } });
  await audit(user.id, `WELFARE_${kind}`, "WelfareReport", report.id, { reference: report.reference });
  if (visible) {
    await notifyUsers([report.reporterId], {
      title: kind === "INFO_REQUEST" ? `More information needed on ${report.reference}` : `New response on ${report.reference}`,
      body: kind === "INFO_REQUEST" ? "The Student Council needs more information from you. Open your report to reply." : "The Student Council added a response to your report.",
      link: `/welfare/reports/${report.id}`,
    }).catch(() => {});
  }
  go(back, { ok: visible ? "Message sent to the student." : "Internal note saved. The student cannot see it." });
}

export async function assignReportAction(fd: FormData) {
  const { user, report, back } = await loadReport(fd, "welfare.manage");
  const assigneeId = opt(fd, "assigneeId");
  let label = "Unassigned";
  if (assigneeId) {
    const a = await db.user.findFirst({ where: { id: assigneeId, isActive: true, role: { in: ["WELFARE_OFFICER", "SUPER_ADMIN"] } } });
    if (!a) go(back, { error: "Choose a welfare officer from the list." });
    label = a.name;
  }
  await db.$transaction([
    db.welfareReport.update({ where: { id: report.id }, data: { assignedToId: assigneeId } }),
    db.welfareUpdate.create({ data: { reportId: report.id, authorId: user.id, authorIsStaff: true, kind: "ASSIGNED", message: `Assigned to ${label}.`, visibleToStudent: false } }),
  ]);
  await audit(user.id, "WELFARE_ASSIGNED", "WelfareReport", report.id, { reference: report.reference, assignedToId: assigneeId });
  if (assigneeId && assigneeId !== user.id) {
    await notifyUsers([assigneeId], { title: `Welfare report assigned: ${report.reference}`, body: "A report was assigned to you.", link: `/admin/welfare/${report.id}` }).catch(() => {});
  }
  go(back, { ok: assigneeId ? `Assigned to ${label}.` : "Assignment removed." });
}

// ───────────── Accommodation requests and the waiting list ─────────────
const decisionSchema = z.object({
  status: z.enum(ACC_STATUSES),
  waitlistPosition: z.coerce.number().int().min(1).max(5000).optional(),
});

export async function updateRequestAction(fd: FormData) {
  const user = await requirePermission("welfare.manage");
  const id = s(fd, "id");
  const back = `/admin/welfare/accommodation/${id}`;
  const request = await db.accommodationRequest.findUnique({ where: { id } });
  if (!request) go("/admin/welfare/accommodation", { error: "That request no longer exists." });

  const p = decisionSchema.safeParse({ status: s(fd, "status"), waitlistPosition: s(fd, "waitlistPosition") || undefined });
  if (!p.success) go(back, { error: "Choose a status. A waitlist position must be a whole number." });
  const reason = opt(fd, "reason")?.slice(0, 1500) ?? null;
  const decided = ["APPROVED", "REJECTED", "WAITLISTED"].includes(p.data.status);
  if (decided && !reason) go(back, { error: "Record the reason for this decision." });

  const now = new Date();
  await db.$transaction([
    db.accommodationRequest.update({
      where: { id },
      data: {
        status: p.data.status,
        decisionReason: decided ? reason : request.decisionReason,
        waitlistPosition: p.data.status === "WAITLISTED" ? p.data.waitlistPosition ?? null : null,
        decidedById: decided ? user.id : request.decidedById,
        decidedAt: decided ? now : request.decidedAt,
      },
    }),
    db.welfareUpdate.create({
      data: {
        requestId: id, authorId: user.id, authorIsStaff: true, kind: p.data.status === request.status ? "RESPONSE" : "STATUS",
        message: reason ?? `Status changed to ${ACC_STATUS_LABEL[p.data.status]}.`, fromStatus: request.status, toStatus: p.data.status, visibleToStudent: true,
      },
    }),
  ]);
  await audit(user.id, "ACCOMMODATION_STATUS_CHANGED", "AccommodationRequest", id, { reference: request.reference, from: request.status, to: p.data.status });
  await notifyUsers([request.studentId], {
    title: `Update on ${request.reference}`,
    body: `${ACC_STATUS_LABEL[p.data.status]}. ${p.data.status === "APPROVED" || p.data.status === "WAITLISTED" ? HOUSING_DISCLAIMER : "Open your request to read the update."}`,
    link: `/welfare/accommodation/${id}`,
  }).catch(() => {});
  go(back, { ok: "Request updated and the student was notified." });
}

export async function addRequestUpdateAction(fd: FormData) {
  const user = await requirePermission("welfare.manage");
  const id = s(fd, "id");
  const back = `/admin/welfare/accommodation/${id}`;
  const request = await db.accommodationRequest.findUnique({ where: { id } });
  if (!request) go("/admin/welfare/accommodation", { error: "That request no longer exists." });
  const kind = s(fd, "kind");
  if (!["RESPONSE", "INFO_REQUEST", "NOTE"].includes(kind)) go(back, { error: "Choose the type of message." });
  const message = s(fd, "message");
  if (message.length < 3) go(back, { error: "Write a message first." });
  if (message.length > 2000) go(back, { error: "Keep the message under 2000 characters." });
  const visible = kind !== "NOTE";

  await db.welfareUpdate.create({ data: { requestId: id, authorId: user.id, authorIsStaff: true, kind, message, visibleToStudent: visible } });
  await audit(user.id, `ACCOMMODATION_${kind}`, "AccommodationRequest", id, { reference: request.reference });
  if (visible) {
    await notifyUsers([request.studentId], {
      title: `New message on ${request.reference}`,
      body: "The Student Council added a message to your accommodation request.",
      link: `/welfare/accommodation/${id}`,
    }).catch(() => {});
  }
  go(back, { ok: visible ? "Message sent to the student." : "Internal note saved. The student cannot see it." });
}

/** Records that a place became available. It never allocates a room to anyone. */
export async function recordVacancyAction(fd: FormData) {
  const user = await requirePermission("welfare.manage");
  const back = "/admin/welfare/accommodation";
  const hallRaw = s(fd, "hall");
  const hall = hallRaw ? Number(hallRaw) : null;
  if (hall !== null && (!Number.isInteger(hall) || hall < 1 || hall > HALLS)) go(back, { error: `Choose a hall from 1 to ${HALLS}.` });
  const rooms = Number(s(fd, "rooms") || 1);
  if (!Number.isInteger(rooms) || rooms < 1 || rooms > ROOMS_PER_HALL) go(back, { error: `Number of places must be between 1 and ${ROOMS_PER_HALL}.` });
  const note = s(fd, "note").slice(0, 500);

  const vacancy = await db.accommodationVacancy.create({ data: { hall, rooms, note, recordedById: user.id } });
  await audit(user.id, "ACCOMMODATION_VACANCY_RECORDED", "AccommodationVacancy", vacancy.id, { hall, rooms });

  let notified = 0;
  if (fd.get("notifyWaitlisted") === "on") {
    const waiting = await db.accommodationRequest.findMany({ where: { status: "WAITLISTED" }, select: { studentId: true } });
    const ids = Array.from(new Set(waiting.map((w) => w.studentId)));
    await notifyUsers(ids, {
      title: "A vacancy was recorded",
      body: `The Student Council recorded that a place may be available. This is not an offer of a room. ${HOUSING_DISCLAIMER}`,
      link: "/welfare",
    }).catch(() => {});
    notified = ids.length;
  }
  go(back, { ok: notified ? `Vacancy recorded and ${notified} waitlisted student${notified === 1 ? "" : "s"} informed.` : "Vacancy recorded." });
}
