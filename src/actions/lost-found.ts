"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireUser, requirePermission } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { fileFrom, uploadFile } from "@/lib/storage";
import { rateLimit } from "@/lib/rate-limit";
import { go } from "@/lib/utils";

const CATEGORIES = ["PHONE","LAPTOP","WALLET","ID_CARD","STUDENT_ID","BOOKS","KEYS","BAGS","CLOTHING","ELECTRONICS","OTHER"] as const;
const TYPES = ["LOST","FOUND"] as const;
const s = (fd: FormData, key: string) => String(fd.get(key) ?? "").trim();
const opt = (fd: FormData, key: string) => s(fd, key) || null;

export async function submitLostFoundReportAction(fd: FormData) {
  const user = await requireUser();
  const type = s(fd, "type");
  const title = s(fd, "title");
  const category = s(fd, "category");
  const description = s(fd, "description");
  const location = s(fd, "location");
  const itemDate = new Date(s(fd, "itemDate"));
  const reporterName = s(fd, "reporterName") || user.name;
  const reporterContact = s(fd, "reporterContact") || user.phone || user.email;
  const back = "/lost-found/report";
  if (!rateLimit(`lost-found-report:${user.id}`, 4, 60 * 60 * 1000)) go(back, { error: "Too many reports. Please try again later." });
  if (!(TYPES as readonly string[]).includes(type) || !(CATEGORIES as readonly string[]).includes(category))
    go(back, { error: "Choose a valid report type and item category." });
  if (title.length < 2 || title.length > 100 || description.length < 10 || description.length > 1200 ||
      !location || location.length > 160 || !reporterName || reporterName.length > 100 ||
      reporterContact.length < 5 || reporterContact.length > 120 || Number.isNaN(itemDate.getTime()) || itemDate > new Date())
    go(back, { error: "Please complete all required fields with valid information. The item date cannot be in the future." });
  if (type === "FOUND" && !(["WITH_FINDER","WITH_COUNCIL","WITH_SECURITY"] as string[]).includes(s(fd, "collectionStatus")))
    go(back, { error: "Choose where the found item is currently held." });

  let photoUrl: string | null = null;
  try { photoUrl = await uploadFile(fileFrom(fd, "photo"), "image"); }
  catch (error) { go(back, { error: (error as Error).message }); }

  const report = await db.lostFoundReport.create({
    data: {
      type: type as "LOST" | "FOUND", title, category: category as typeof CATEGORIES[number],
      description, location, itemDate, reporterId: user.id, reporterName,
      reporterContact, photoUrl, collectionStatus: type === "FOUND" ? s(fd, "collectionStatus") : null,
      status: "PENDING",
    },
  });
  await audit(user.id, "LOST_FOUND_REPORT_SUBMITTED", "LostFoundReport", report.id, { type });
  revalidatePath("/lost-found");
  go("/lost-found/my-reports", { ok: "Your report has been submitted for Student Council review." });
}

export async function submitLostFoundClaimAction(fd: FormData) {
  const user = await requireUser();
  const reportId = s(fd, "reportId");
  const back = `/lost-found/${reportId}/claim`;
  if (!rateLimit(`lost-found-claim:${user.id}`, 5, 24 * 60 * 60 * 1000))
    go(back, { error: "Too many claim requests. Please try again tomorrow." });
  const report = await db.lostFoundReport.findUnique({ where: { id: reportId } });
  if (!report || report.type !== "FOUND" || report.status !== "FOUND" || report.reporterId === user.id)
    go("/lost-found", { error: "This item is not available for a claim." });
  const name = s(fd, "name"), contact = s(fd, "contact"), proof = s(fd, "proof");
  if (name.length < 2 || contact.length < 5 || proof.length < 20 || proof.length > 1500)
    go(back, { error: "Please provide your name, contact details and a meaningful ownership description." });
  try {
    await db.lostFoundClaim.create({
      data: { reportId, claimantId: user.id, name, studentId: opt(fd, "studentId"), contact, proof },
    });
  } catch {
    go(back, { error: "You have already submitted a claim for this item." });
  }
  await audit(user.id, "LOST_FOUND_CLAIM_SUBMITTED", "LostFoundReport", reportId);
  revalidatePath("/lost-found/my-reports");
  go("/lost-found", { ok: "Your claim was sent privately to the person who reported the item." });
}

export async function reviewLostFoundClaimAction(fd: FormData) {
  const user = await requireUser();
  const claimId = s(fd, "claimId");
  const decision = s(fd, "decision");
  const claim = await db.lostFoundClaim.findUnique({ where: { id: claimId }, include: { report: true } });
  if (!claim || claim.report.reporterId !== user.id || claim.status !== "PENDING" || (decision === "ACCEPTED" && claim.report.status !== "FOUND"))
    go("/lost-found/my-reports", { error: "You are not authorised to review this claim." });
  if (decision !== "ACCEPTED" && decision !== "REJECTED")
    go("/lost-found/my-reports", { error: "Invalid claim decision." });
  await db.$transaction(async (tx) => {
    await tx.lostFoundClaim.update({ where: { id: claimId }, data: { status: decision as "ACCEPTED" | "REJECTED", reviewedAt: new Date() } });
    if (decision === "ACCEPTED") await tx.lostFoundReport.update({ where: { id: claim.reportId }, data: { status: "CLAIMED" } });
  });
  await audit(user.id, `LOST_FOUND_CLAIM_${decision}`, "LostFoundClaim", claimId);
  revalidatePath("/lost-found");
  revalidatePath("/lost-found/my-reports");
  go("/lost-found/my-reports", { ok: decision === "ACCEPTED" ? "Claim accepted. The item is now marked as being verified." : "Claim rejected." });
}

export async function reviewLostFoundReportAction(fd: FormData) {
  const user = await requirePermission("lostfound.manage");
  const id = s(fd, "id"), decision = s(fd, "decision");
  const report = await db.lostFoundReport.findUnique({ where: { id } });
  if (!report) go("/admin/lost-found", { error: "Report not found." });
  if (decision === "APPROVE") {
    await db.lostFoundReport.update({ where: { id }, data: { status: report.type, reviewedAt: new Date(), reviewedById: user.id } });
  } else if (decision === "REJECT") {
    await db.lostFoundReport.update({ where: { id }, data: { status: "REJECTED", reviewedAt: new Date(), reviewedById: user.id } });
  } else go("/admin/lost-found", { error: "Invalid report decision." });
  await audit(user.id, `LOST_FOUND_REPORT_${decision}D`, "LostFoundReport", id);
  revalidatePath("/lost-found"); revalidatePath("/admin/lost-found");
  go("/admin/lost-found", { ok: decision === "APPROVE" ? "Report approved and published." : "Report rejected." });
}

export async function adminReviewLostFoundClaimAction(fd: FormData) {
  const user = await requirePermission("lostfound.manage");
  const id = s(fd, "claimId"), decision = s(fd, "decision");
  const claim = await db.lostFoundClaim.findUnique({ where: { id }, include: { report: true } });
  if (!claim || claim.status !== "PENDING" || (decision !== "ACCEPTED" && decision !== "REJECTED") || (decision === "ACCEPTED" && claim.report.status !== "FOUND"))
    go("/admin/lost-found", { error: "That claim cannot be reviewed." });
  await db.$transaction(async (tx) => {
    await tx.lostFoundClaim.update({ where: { id }, data: { status: decision as "ACCEPTED" | "REJECTED", reviewedAt: new Date() } });
    if (decision === "ACCEPTED") await tx.lostFoundReport.update({ where: { id: claim.reportId }, data: { status: "CLAIMED" } });
  });
  await audit(user.id, `LOST_FOUND_CLAIM_${decision}`, "LostFoundClaim", id);
  revalidatePath("/lost-found"); revalidatePath("/admin/lost-found");
  go("/admin/lost-found", { ok: "Claim decision saved." });
}

export async function markLostFoundReturnedAction(fd: FormData) {
  const user = await requirePermission("lostfound.manage");
  const id = s(fd, "id");
  await db.lostFoundReport.update({ where: { id }, data: { status: "RETURNED", returnedAt: new Date() } });
  await audit(user.id, "LOST_FOUND_ITEM_RETURNED", "LostFoundReport", id);
  revalidatePath("/lost-found"); revalidatePath("/admin/lost-found");
  go("/admin/lost-found", { ok: "Item marked as returned and removed from active listings." });
}

export async function deleteLostFoundReportAction(fd: FormData) {
  const user = await requirePermission("lostfound.manage");
  const id = s(fd, "id");
  await db.lostFoundReport.delete({ where: { id } });
  await audit(user.id, "LOST_FOUND_REPORT_DELETED", "LostFoundReport", id);
  revalidatePath("/lost-found"); revalidatePath("/admin/lost-found");
  go("/admin/lost-found", { ok: "Report removed." });
}

export async function updateLostFoundReportAction(fd: FormData) {
  const user = await requirePermission("lostfound.manage");
  const id = s(fd, "id"), title = s(fd, "title"), description = s(fd, "description"), location = s(fd, "location");
  if (title.length < 2 || title.length > 100 || description.length < 10 || description.length > 1200 || !location || location.length > 160)
    go("/admin/lost-found", { error: "Enter a valid title, description and location." });
  const report = await db.lostFoundReport.update({ where: { id }, data: { title, description, location, collectionStatus: opt(fd, "collectionStatus") } });
  await audit(user.id, "LOST_FOUND_REPORT_EDITED", "LostFoundReport", report.id);
  revalidatePath("/lost-found"); revalidatePath("/admin/lost-found");
  go("/admin/lost-found", { ok: "Report details updated." });
}
