"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { clientIp, requirePermission, requireUser } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { notifyUsers } from "@/lib/notify";
import { rateLimit } from "@/lib/rate-limit";
import { fileFrom, uploadFile } from "@/lib/storage";
import { go } from "@/lib/utils";
import { CATEGORIES, FOUND_STATUSES, LOST_STATUSES, isValidContact, parseDay, safeAdminBack } from "@/lib/lostfound";

const s = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const opt = (fd: FormData, k: string) => s(fd, k) || null;
const HOUR = 3600_000;
const DAY = 24 * HOUR;
const HELD = ["WITH_FINDER", "WITH_COUNCIL", "WITH_SECURITY"] as const;

const refresh = (id?: string) => {
  revalidatePath("/lost-and-found");
  if (id) revalidatePath(`/lost-and-found/${id}`);
};

const contactField = z.string().trim().refine(isValidContact, "Enter a valid phone number or email address.");

const reportSchema = z.object({
  kind: z.enum(["LOST", "FOUND"]),
  title: z.string().trim().min(3, "Give the item a short name (at least 3 characters).").max(80, "Keep the item name under 80 characters."),
  category: z.enum(CATEGORIES, { errorMap: () => ({ message: "Choose a category." }) }),
  description: z.string().trim().min(10, "Describe the item in at least 10 characters (colour, brand, marks).").max(1000, "Keep the description under 1000 characters."),
  location: z.string().trim().min(2, "Say where it was lost or found.").max(120, "Keep the location under 120 characters."),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a valid date."),
  reporterName: z.string().trim().min(2, "Enter your name.").max(80, "Keep your name under 80 characters."),
  contact: contactField,
  heldBy: z.enum(HELD).optional(),
});

// ───────────── Student: report a lost or found item ─────────────
export async function reportItemAction(fd: FormData) {
  const user = await requireUser();
  const kindRaw = s(fd, "kind");
  if (kindRaw !== "LOST" && kindRaw !== "FOUND") go("/lost-and-found", { error: "Choose whether you lost or found an item." });
  const kind = kindRaw;
  const back = `/lost-and-found/report/${kind.toLowerCase()}`;

  // Honeypot: real people never see or fill this field. Bots do. Pretend it worked.
  if (s(fd, "website")) go("/lost-and-found", { ok: "Thank you. Your report has been received." });

  const ip = await clientIp();
  if (!rateLimit(`lf:u:${user.id}`, 5, HOUR) || !rateLimit(`lf:ip:${ip}`, 15, HOUR)) {
    go(back, { error: "You have sent several reports recently. Please try again in a while." });
  }

  const p = reportSchema.safeParse({
    kind, title: s(fd, "title"), category: s(fd, "category"), description: s(fd, "description"),
    location: s(fd, "location"), date: s(fd, "date"), reporterName: s(fd, "reporterName"),
    contact: s(fd, "contact"), heldBy: s(fd, "heldBy") || undefined,
  });
  if (!p.success) go(back, { error: p.error.issues[0].message });
  const d = p.data;
  if (kind === "FOUND" && !d.heldBy) go(back, { error: "Tell us where the item is now." });

  const when = parseDay(d.date);
  if (Number.isNaN(when.getTime())) go(back, { error: "Choose a valid date." });
  if (when.getTime() > Date.now() + DAY) go(back, { error: "The date cannot be in the future." });
  if (when.getTime() < Date.now() - 365 * DAY) go(back, { error: "The date is more than a year ago. Please check it." });

  // Spam and duplicate protection
  const active = await db.lostFoundItem.count({ where: { reporterId: user.id, status: { not: "RETURNED" } } });
  if (active >= 20) go(back, { error: "You have 20 open reports. Mark some as returned before adding more." });
  const dup = await db.lostFoundItem.findFirst({
    where: { reporterId: user.id, kind, title: { equals: d.title, mode: "insensitive" }, createdAt: { gt: new Date(Date.now() - DAY) } },
  });
  if (dup) go(`/lost-and-found/${dup.id}`, { error: "You already reported this item in the last 24 hours." });

  let imageUrl: string | null = null;
  try {
    imageUrl = await uploadFile(fileFrom(fd, "image"), "image");
  } catch (e) {
    go(back, { error: (e as Error).message });
  }

  const item = await db.lostFoundItem.create({
    data: {
      kind, status: kind, title: d.title, category: d.category, description: d.description, imageUrl,
      location: d.location, eventDate: when, reporterId: user.id, reporterName: d.reporterName, contact: d.contact,
      heldBy: kind === "FOUND" ? d.heldBy : null,
    },
  });
  await audit(user.id, kind === "LOST" ? "LOSTFOUND_LOST_REPORTED" : "LOSTFOUND_FOUND_REPORTED", "LostFoundItem", item.id);
  refresh();
  go(`/lost-and-found/${item.id}`, {
    ok: kind === "LOST"
      ? "Your lost item report is now published. We will notify you if someone gets in touch."
      : "Thank you for handing this in. The report is live so the owner can find it.",
  });
}

// ───────────── Student: claim a found item / tell an owner you found theirs ─────────────
const claimSchema = z.object({
  itemId: z.string().min(1),
  claimantName: z.string().trim().min(2, "Enter your name.").max(80, "Keep your name under 80 characters."),
  studentId: z.string().trim().max(30, "That student ID is too long.").regex(/^[A-Za-z0-9/\-\s]*$/, "Student ID can only contain letters, numbers, / and -.").optional(),
  contact: contactField,
  proof: z.string().trim().min(20, "Please write at least 20 characters so the finder can verify you.").max(1000, "Keep this under 1000 characters."),
});

export async function claimItemAction(fd: FormData) {
  const user = await requireUser();
  const itemId = s(fd, "itemId");
  const back = `/lost-and-found/${itemId}`;
  if (!rateLimit(`lfc:${user.id}`, 5, HOUR)) go(back, { error: "Too many requests. Please try again in a while." });

  const p = claimSchema.safeParse({
    itemId, claimantName: s(fd, "claimantName"), studentId: s(fd, "studentId") || undefined,
    contact: s(fd, "contact"), proof: s(fd, "proof"),
  });
  if (!p.success) go(back, { error: p.error.issues[0].message });

  const item = await db.lostFoundItem.findUnique({ where: { id: itemId } });
  if (!item || item.moderation !== "APPROVED") go("/lost-and-found", { error: "That item is no longer available." });
  if (item.reporterId === user.id) go(back, { error: "You cannot respond to your own report." });
  const open = item.kind === "FOUND" ? item.status === "FOUND" : item.status === "LOST";
  if (!open) go(back, { error: "This item is no longer open for requests." });

  try {
    await db.lostFoundClaim.create({
      data: {
        itemId, claimantId: user.id, claimantName: p.data.claimantName,
        studentId: item.kind === "FOUND" ? p.data.studentId ?? null : null,
        contact: p.data.contact, proof: p.data.proof,
      },
    });
  } catch (e) {
    if ((e as { code?: string }).code === "P2002") go(back, { error: "You have already sent a request for this item." });
    throw e;
  }

  await audit(user.id, "LOSTFOUND_CLAIM_SUBMITTED", "LostFoundItem", itemId);
  // Never put the claimant's details or proof in a notification or email
  await notifyUsers([item.reporterId], {
    title: item.kind === "FOUND" ? "Someone claimed your found item" : "Someone says they found your item",
    body: `There is a new request about "${item.title}". Open it to read the details and respond.`,
    link: "/lost-and-found/mine",
  }).catch(() => {});
  refresh(itemId);
  go(back, { ok: "Request sent. The person handling this item will review it and you will be notified." });
}

// ───────────── Reporter or administrator: approve / reject a claim ─────────────
export async function reviewClaimAction(fd: FormData) {
  const user = await requireUser();
  const claim = await db.lostFoundClaim.findUnique({ where: { id: s(fd, "claimId") }, include: { item: true } });
  if (!claim) go("/lost-and-found", { error: "That request no longer exists." });
  const item = claim.item;
  const back = `/lost-and-found/${item.id}`;
  const isAdmin = can(user.role, "lostfound.manage");
  if (item.reporterId !== user.id && !isAdmin) go(back, { error: "Only the person who reported this item or a Council administrator can review requests." });
  if (item.status === "RETURNED") go(back, { error: "This item has already been returned." });

  const decision = s(fd, "decision");
  const note = opt(fd, "note")?.slice(0, 300) ?? null;
  const now = new Date();

  if (decision === "APPROVE") {
    if (claim.status !== "PENDING") go(back, { error: "That request has already been reviewed." });
    if (item.kind === "FOUND" && item.status === "CLAIMED") go(back, { error: "Another claim has already been approved for this item." });
    if (item.kind === "FOUND") {
      await db.$transaction([
        db.lostFoundClaim.update({ where: { id: claim.id }, data: { status: "APPROVED", reviewedAt: now, reviewNote: note } }),
        db.lostFoundClaim.updateMany({
          where: { itemId: item.id, id: { not: claim.id }, status: "PENDING" },
          data: { status: "REJECTED", reviewedAt: now, reviewNote: "Another claim was approved for this item." },
        }),
        db.lostFoundItem.update({ where: { id: item.id }, data: { status: "CLAIMED" } }),
      ]);
    } else {
      await db.lostFoundClaim.update({ where: { id: claim.id }, data: { status: "APPROVED", reviewedAt: now, reviewNote: note } });
    }
    await notifyUsers([claim.claimantId], {
      title: "Your request was approved",
      body: `Your request about "${item.title}" was approved. Open the item page to see how to arrange collection.`,
      link: back,
    }).catch(() => {});
    await audit(user.id, "LOSTFOUND_CLAIM_APPROVED", "LostFoundItem", item.id, { claimId: claim.id });
    refresh(item.id);
    go(back, { ok: "Approved. The student can now see how to reach you. Mark the item as returned once it is handed over." });
  }

  if (decision === "REJECT") {
    if (claim.status === "REJECTED") go(back, { error: "That request was already rejected." });
    const wasApproved = claim.status === "APPROVED";
    await db.lostFoundClaim.update({ where: { id: claim.id }, data: { status: "REJECTED", reviewedAt: now, reviewNote: note } });
    if (wasApproved && item.kind === "FOUND" && item.status === "CLAIMED") {
      await db.lostFoundItem.update({ where: { id: item.id }, data: { status: "FOUND" } });
    }
    await notifyUsers([claim.claimantId], {
      title: "Your request was not approved",
      body: `Your request about "${item.title}" could not be verified.${note ? ` Note: ${note}` : ""}`,
      link: back,
    }).catch(() => {});
    await audit(user.id, "LOSTFOUND_CLAIM_REJECTED", "LostFoundItem", item.id, { claimId: claim.id });
    refresh(item.id);
    go(back, { ok: "Request rejected." });
  }

  go(back, { error: "Choose approve or reject." });
}

// ───────────── Reporter or administrator: mark as returned ─────────────
export async function markReturnedAction(fd: FormData) {
  const user = await requireUser();
  const item = await db.lostFoundItem.findUnique({ where: { id: s(fd, "id") } });
  if (!item) go("/lost-and-found", { error: "That item no longer exists." });
  const back = `/lost-and-found/${item.id}`;
  const isAdmin = can(user.role, "lostfound.manage");
  if (item.reporterId !== user.id && !isAdmin) go(back, { error: "Only the person who reported this item or a Council administrator can do that." });
  if (item.status === "RETURNED") go(back, { error: "This item is already marked as returned." });

  await db.lostFoundItem.update({ where: { id: item.id }, data: { status: "RETURNED", returnedAt: new Date() } });
  if (item.reporterId !== user.id) {
    await notifyUsers([item.reporterId], {
      title: "Your report was marked as returned",
      body: `A Council administrator marked "${item.title}" as returned to its owner.`,
      link: back,
    }).catch(() => {});
  }
  await audit(user.id, "LOSTFOUND_RETURNED", "LostFoundItem", item.id);
  refresh(item.id);
  go(back, { ok: "Marked as returned. It no longer appears in the active listings." });
}

// ───────────── Administrator ─────────────
export async function moderateItemAction(fd: FormData) {
  const u = await requirePermission("lostfound.manage");
  const id = s(fd, "id");
  const back = safeAdminBack(s(fd, "back"), "/admin/lost-and-found");
  const approve = s(fd, "decision") === "APPROVE";
  const reason = opt(fd, "reason")?.slice(0, 300) ?? "Removed by a Council administrator.";
  const item = await db.lostFoundItem.update({
    where: { id },
    data: approve ? { moderation: "APPROVED", rejectionReason: null } : { moderation: "REJECTED", rejectionReason: reason },
  });
  if (!approve) {
    await notifyUsers([item.reporterId], {
      title: "Your Lost & Found report was hidden",
      body: `"${item.title}" is no longer shown publicly. Reason: ${reason}`,
      link: `/lost-and-found/${item.id}`,
    }).catch(() => {});
  }
  await audit(u.id, approve ? "LOSTFOUND_APPROVED" : "LOSTFOUND_REJECTED", "LostFoundItem", id);
  refresh(id);
  go(back, { ok: approve ? "Report approved and visible." : "Report hidden from public listings." });
}

const editSchema = z.object({
  title: z.string().trim().min(3, "The item name is too short.").max(80, "The item name is too long."),
  category: z.enum(CATEGORIES, { errorMap: () => ({ message: "Choose a category." }) }),
  description: z.string().trim().min(10, "The description is too short.").max(1000, "The description is too long."),
  location: z.string().trim().min(2, "The location is too short.").max(120, "The location is too long."),
  heldBy: z.enum(HELD).optional(),
});

export async function updateItemAction(fd: FormData) {
  const u = await requirePermission("lostfound.manage");
  const id = s(fd, "id");
  const back = `/admin/lost-and-found/${id}`;
  const item = await db.lostFoundItem.findUnique({ where: { id } });
  if (!item) go("/admin/lost-and-found", { error: "That report no longer exists." });

  const p = editSchema.safeParse({
    title: s(fd, "title"), category: s(fd, "category"), description: s(fd, "description"),
    location: s(fd, "location"), heldBy: s(fd, "heldBy") || undefined,
  });
  if (!p.success) go(back, { error: p.error.issues[0].message });

  const status = s(fd, "status");
  const allowed: readonly string[] = item.kind === "LOST" ? LOST_STATUSES : FOUND_STATUSES;
  if (!allowed.includes(status)) go(back, { error: "That status does not apply to this type of report." });

  await db.lostFoundItem.update({
    where: { id },
    data: {
      title: p.data.title, category: p.data.category, description: p.data.description, location: p.data.location,
      heldBy: item.kind === "FOUND" ? p.data.heldBy ?? item.heldBy : null,
      status: status as "LOST" | "FOUND" | "CLAIMED" | "RETURNED",
      returnedAt: status === "RETURNED" ? item.returnedAt ?? new Date() : null,
    },
  });
  await audit(u.id, "LOSTFOUND_EDITED", "LostFoundItem", id);
  refresh(id);
  go(back, { ok: "Report updated." });
}

export async function deleteItemAction(fd: FormData) {
  const u = await requirePermission("lostfound.manage");
  const id = s(fd, "id");
  if (fd.get("confirm") !== "on") go(`/admin/lost-and-found/${id}`, { error: "Tick the box to confirm you want to delete this report." });
  await db.lostFoundItem.deleteMany({ where: { id } });
  await audit(u.id, "LOSTFOUND_DELETED", "LostFoundItem", id);
  refresh();
  go("/admin/lost-and-found", { ok: "Report deleted." });
}
