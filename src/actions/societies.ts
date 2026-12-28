"use server";
import { revalidatePath } from "next/cache";
import { MediaKind, SocietyPostType } from "@prisma/client";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { requirePermission, requireUser } from "@/lib/auth";
import { fileFrom, uploadFile } from "@/lib/storage";
import { embedFor, LEADER_ROLES } from "@/lib/societies";
import { go, parseLocal, uniqueSlug } from "@/lib/utils";

const s = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const opt = (fd: FormData, k: string) => s(fd, k) || null;
const bool = (fd: FormData, k: string) => fd.get(k) === "on";
const when = (fd: FormData, k: string) => (s(fd, k) ? parseLocal(s(fd, k)) : null);

/** Upload one file; a storage or type error is shown as a flash message on `back`. */
async function uploadOrFail(file: File | null, kind: "image" | "video", back: string) {
  try { return await uploadFile(file, kind); }
  catch (e) { go(back, { error: (e as Error).message }); }
}

async function uploadMany(fd: FormData, name: string, back: string): Promise<string[]> {
  const files = fd.getAll(name).filter((f): f is File => f instanceof File && f.size > 0);
  if (files.length > 8) go(back, { error: "Upload at most 8 images at a time." });
  const urls: string[] = [];
  for (const f of files) {
    const url = await uploadOrFail(f, "image", back);
    if (url) urls.push(url);
  }
  return urls;
}

async function programmeTaken(programme: string, exceptId?: string) {
  return db.society.findFirst({
    where: {
      programme: { equals: programme, mode: "insensitive" },
      status: { in: ["PENDING", "APPROVED"] },
      ...(exceptId ? { NOT: { id: exceptId } } : {}),
    },
  });
}

// ───────────── Student: register a society ─────────────
export async function registerSocietyAction(fd: FormData) {
  const user = await requireUser();
  const back = "/societies/register";
  const name = s(fd, "name");
  const programme = s(fd, "programme");
  const description = s(fd, "description");
  if (name.length < 3 || programme.length < 3) go(back, { error: "Society name and academic programme are required." });
  if (description.length < 30) go(back, { error: "Please describe the society in at least 30 characters." });
  if (!bool(fd, "confirm")) go(back, { error: "Please tick the confirmation box before submitting." });
  if (await programmeTaken(programme)) {
    go(back, { error: `A society for ${programme} is already registered or awaiting approval.` });
  }

  const logoUrl = await uploadOrFail(fileFrom(fd, "logo"), "image", back);
  const society = await db.society.create({
    data: {
      name, slug: uniqueSlug(name), programme, description,
      objectives: s(fd, "objectives"), logoUrl,
      contactName: opt(fd, "contactName"), contactEmail: opt(fd, "contactEmail"), contactPhone: opt(fd, "contactPhone"),
      submittedById: user.id,
    },
  });

  const leaders = LEADER_ROLES
    .map((role, i) => ({ role, name: s(fd, `leader_${i}_name`), email: opt(fd, `leader_${i}_email`), phone: opt(fd, `leader_${i}_phone`), displayOrder: i + 1 }))
    .filter((l) => l.name);
  if (leaders.length) await db.societyLeader.createMany({ data: leaders.map((l) => ({ ...l, societyId: society.id })) });

  await audit(user.id, "SOCIETY_SUBMITTED", "Society", society.id);
  go("/societies", { ok: "Thank you. Your society request has been submitted and will appear once the Council administrator approves it." });
}

// ───────────── Administrator: approve or reject ─────────────
export async function setSocietyStatusAction(fd: FormData) {
  const u = await requirePermission("societies.approve");
  const back = "/admin/societies";
  const id = s(fd, "id");
  const approved = s(fd, "status") === "APPROVED";
  const society = await db.society.update({
    where: { id },
    data: approved
      ? { status: "APPROVED", approvedAt: new Date(), rejectionReason: null }
      : { status: "REJECTED", approvedAt: null, rejectionReason: opt(fd, "reason") },
  });
  await audit(u.id, approved ? "SOCIETY_APPROVED" : "SOCIETY_REJECTED", "Society", id);
  revalidatePath("/societies");
  revalidatePath(`/societies/${society.slug}`);
  go(back, { ok: approved ? "Society approved and published." : "Society request rejected." });
}

// ───────────── Administrator: society details ─────────────
export async function saveSocietyAction(fd: FormData) {
  const u = await requirePermission("societies.manage");
  const id = opt(fd, "id");
  const back = id ? `/admin/societies/${id}` : "/admin/societies";
  const name = s(fd, "name");
  const programme = s(fd, "programme");
  if (name.length < 3 || programme.length < 3) go(back, { error: "Name and programme are required." });
  const logo = await uploadOrFail(fileFrom(fd, "logo"), "image", back);
  const data = {
    name, programme,
    description: s(fd, "description"), objectives: s(fd, "objectives"),
    contactName: opt(fd, "contactName"), contactEmail: opt(fd, "contactEmail"), contactPhone: opt(fd, "contactPhone"),
    ...(logo ? { logoUrl: logo } : {}),
  };

  if (id) {
    const society = await db.society.update({ where: { id }, data });
    await audit(u.id, "SOCIETY_UPDATED", "Society", id);
    revalidatePath(`/societies/${society.slug}`);
    revalidatePath("/societies");
    go(back, { ok: "Society details saved." });
  }

  if (await programmeTaken(programme)) go(back, { error: `A society for ${programme} is already registered or awaiting approval.` });
  const society = await db.society.create({
    data: { ...data, slug: uniqueSlug(name), status: "APPROVED", approvedAt: new Date() },
  });
  await audit(u.id, "SOCIETY_CREATED", "Society", society.id);
  revalidatePath("/societies");
  go(`/admin/societies/${society.id}`, { ok: "Society created and published." });
}

// ───────────── Administrator: leadership ─────────────
export async function saveLeaderAction(fd: FormData) {
  const u = await requirePermission("societies.manage");
  const societyId = s(fd, "societyId");
  const id = opt(fd, "id");
  const back = `/admin/societies/${societyId}`;
  const role = s(fd, "role");
  const name = s(fd, "name");
  if (!role || !name) go(back, { error: "Role and name are required." });
  const photo = await uploadOrFail(fileFrom(fd, "photo"), "image", back);
  const data = {
    role, name, email: opt(fd, "email"), phone: opt(fd, "phone"),
    displayOrder: Number(fd.get("displayOrder")) || 100,
    ...(photo ? { photoUrl: photo } : {}),
  };
  if (id) await db.societyLeader.updateMany({ where: { id, societyId }, data });
  else await db.societyLeader.create({ data: { ...data, societyId } });
  await audit(u.id, "SOCIETY_LEADER_SAVED", "Society", societyId);
  const soc = await db.society.findUnique({ where: { id: societyId }, select: { slug: true } });
  if (soc) revalidatePath(`/societies/${soc.slug}`);
  go(back, { ok: "Leader saved." });
}

export async function deleteLeaderAction(fd: FormData) {
  const u = await requirePermission("societies.manage");
  const societyId = s(fd, "societyId");
  await db.societyLeader.deleteMany({ where: { id: s(fd, "id"), societyId } });
  await audit(u.id, "SOCIETY_LEADER_DELETED", "Society", societyId);
  const soc = await db.society.findUnique({ where: { id: societyId }, select: { slug: true } });
  if (soc) revalidatePath(`/societies/${soc.slug}`);
  go(`/admin/societies/${societyId}`, { ok: "Leader removed." });
}

// ───────────── Administrator: posts (news, events, activities, achievements, meetings) ─────────────
export async function savePostAction(fd: FormData) {
  const u = await requirePermission("societies.manage");
  const societyId = s(fd, "societyId");
  const id = opt(fd, "id");
  const back = `/admin/societies/${societyId}`;
  const type = s(fd, "type") as SocietyPostType;
  const title = s(fd, "title");
  if (!title) go(back, { error: "A title is required." });
  if (!(Object.values(SocietyPostType) as string[]).includes(type)) go(back, { error: "Choose a post type." });
  const eventDate = when(fd, "eventDate");
  if ((type === "EVENT" || type === "MEETING") && !eventDate) go(back, { error: "Events and meetings need a date and time." });

  // Video: an uploaded file wins over a pasted link. Links must be YouTube, Vimeo or a direct MP4/WebM file.
  const link = s(fd, "videoUrl");
  if (link && !embedFor(link)) go(back, { error: "Video links must be YouTube, Vimeo, or a direct MP4/WebM file link." });
  const directVideo = opt(fd, "uploadedVideoUrl");
  const publicBase = process.env.S3_PUBLIC_URL?.replace(/\/$/, "");
  if (directVideo && (!publicBase || !directVideo.startsWith(`${publicBase}/videos/`))) go(back, { error: "Invalid uploaded video reference. Please upload the video again." });
  const uploadedVideo = directVideo ?? await uploadOrFail(fileFrom(fd, "video"), "video", back);
  const newVideo = uploadedVideo ?? (link || null);

  const newImages = await uploadMany(fd, "images", back);
  const common = {
    type, title, body: String(fd.get("body") ?? "").trim(),
    eventDate, eventEnd: when(fd, "eventEnd"), location: opt(fd, "location"),
  };

  if (id) {
    const existing = await db.societyPost.findFirst({ where: { id, societyId } });
    if (!existing) go(back, { error: "That post no longer exists." });
    const removeImages = fd.getAll("removeImage").map(String);
    const kept = existing.imageUrls.filter((url) => !removeImages.includes(url));
    let video = existing.videoUrl;
    if (bool(fd, "removeVideo")) video = null;
    if (newVideo) video = newVideo;
    await db.societyPost.update({
      where: { id },
      data: { ...common, imageUrls: [...kept, ...newImages], videoUrl: video },
    });
  } else {
    await db.societyPost.create({
      data: { ...common, societyId, imageUrls: newImages, videoUrl: newVideo },
    });
  }

  await audit(u.id, id ? "SOCIETY_POST_EDITED" : "SOCIETY_POST_PUBLISHED", "Society", societyId, { type });
  const soc = await db.society.findUnique({ where: { id: societyId }, select: { slug: true } });
  if (soc) revalidatePath(`/societies/${soc.slug}`);
  go(back, { ok: id ? "Post updated." : "Post published." });
}

export async function deletePostAction(fd: FormData) {
  const u = await requirePermission("societies.manage");
  const societyId = s(fd, "societyId");
  await db.societyPost.deleteMany({ where: { id: s(fd, "id"), societyId } });
  await audit(u.id, "SOCIETY_POST_DELETED", "Society", societyId);
  const soc = await db.society.findUnique({ where: { id: societyId }, select: { slug: true } });
  if (soc) revalidatePath(`/societies/${soc.slug}`);
  go(`/admin/societies/${societyId}`, { ok: "Post deleted." });
}

// ───────────── Administrator: photo and video gallery ─────────────
export async function saveMediaAction(fd: FormData) {
  const u = await requirePermission("societies.manage");
  const societyId = s(fd, "societyId");
  const back = `/admin/societies/${societyId}`;
  const kind: MediaKind = s(fd, "kind") === "VIDEO" ? "VIDEO" : "PHOTO";
  let url: string | null = null;

  if (kind === "VIDEO") {
    const link = s(fd, "videoLink");
    if (link) {
      if (!embedFor(link)) go(back, { error: "Video links must be YouTube, Vimeo, or a direct MP4/WebM file link." });
      url = link;
    } else {
      const directVideo = opt(fd, "uploadedVideoUrl");
      const publicBase = process.env.S3_PUBLIC_URL?.replace(/\/$/, "");
      if (directVideo && (!publicBase || !directVideo.startsWith(`${publicBase}/videos/`))) go(back, { error: "Invalid uploaded video reference. Please upload the video again." });
      url = directVideo ?? await uploadOrFail(fileFrom(fd, "file"), "video", back);
    }
  } else {
    url = await uploadOrFail(fileFrom(fd, "file"), "image", back);
  }
  if (!url) go(back, { error: kind === "VIDEO" ? "Choose a video file or paste a video link." : "Choose an image to upload." });

  await db.societyMedia.create({ data: { societyId, kind, url, caption: opt(fd, "caption") } });
  await audit(u.id, "SOCIETY_MEDIA_ADDED", "Society", societyId, { kind });
  const soc = await db.society.findUnique({ where: { id: societyId }, select: { slug: true } });
  if (soc) revalidatePath(`/societies/${soc.slug}`);
  go(back, { ok: "Media added to the gallery." });
}

export async function deleteMediaAction(fd: FormData) {
  const u = await requirePermission("societies.manage");
  const societyId = s(fd, "societyId");
  await db.societyMedia.deleteMany({ where: { id: s(fd, "id"), societyId } });
  await audit(u.id, "SOCIETY_MEDIA_DELETED", "Society", societyId);
  const soc = await db.society.findUnique({ where: { id: societyId }, select: { slug: true } });
  if (soc) revalidatePath(`/societies/${soc.slug}`);
  go(`/admin/societies/${societyId}`, { ok: "Media removed." });
}
