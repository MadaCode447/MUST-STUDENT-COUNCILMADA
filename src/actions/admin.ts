"use server";
import { revalidatePath } from "next/cache";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { PositionCategory, Prisma, Role } from "@prisma/client";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { requirePermission } from "@/lib/auth";
import { notifyAll, notifyUsers } from "@/lib/notify";
import { fileFrom, uploadFile } from "@/lib/storage";
import { phaseOf, tally } from "@/lib/elections";
import { can } from "@/lib/permissions";
import { go, parseLocal, randomCode, uniqueSlug, sha256 } from "@/lib/utils";
import { mailConfigured, sendMail } from "@/lib/mail";
import { rateLimit } from "@/lib/rate-limit";
import { studentEmailFromRegNumber } from "@/lib/student-email";
import { sameProgramme } from "@/lib/programmes";
import { sameStudentName } from "@/lib/student-identity";

const s = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const opt = (fd: FormData, k: string) => s(fd, k) || null;
const bool = (fd: FormData, k: string) => fd.get(k) === "on";

/** Run an upload, converting thrown messages into a flash error on `back`. */
async function upload(fd: FormData, name: string, kind: "image" | "document", back: string) {
  try { return await uploadFile(fileFrom(fd, name), kind); }
  catch (e) { go(back, { error: (e as Error).message }); }
}

// ───────────── Positions & officeholders ─────────────
export async function savePositionAction(fd: FormData) {
  const u = await requirePermission("positions.manage");
  const id = Number(fd.get("id")) || null;
  const title = s(fd, "title");
  if (title.length < 3) go("/admin/positions", { error: "Title is required." });
  const categoryValue = s(fd, "category");
  if (categoryValue !== "EXECUTIVE" && categoryValue !== "REPRESENTATIVE") {
    go("/admin/positions", { error: "Choose Executive or Representative." });
  }
  const category: PositionCategory = categoryValue;
  const data = {
    title, summary: s(fd, "summary"), responsibilities: s(fd, "responsibilities"),
    category, faculty: opt(fd, "faculty"),
    displayOrder: Number(fd.get("displayOrder")) || 100, isActive: bool(fd, "isActive"),
  };
  if (id) await db.position.update({ where: { id }, data });
  else await db.position.create({ data: { ...data, slug: uniqueSlug(title) } });
  await audit(u.id, "POSITION_SAVED", "Position", String(id ?? title));
  revalidatePath("/leadership");
  go("/admin/positions", { ok: "Position saved." });
}

export async function deletePositionAction(fd: FormData) {
  const u = await requirePermission("positions.manage");
  const id = Number(fd.get("id"));
  if (await db.electionPosition.count({ where: { positionId: id } })) go("/admin/positions", { error: "Used in an election. Deactivate it instead." });
  await db.position.delete({ where: { id } });
  await audit(u.id, "POSITION_DELETED", "Position", String(id));
  revalidatePath("/leadership");
  go("/admin/positions", { ok: "Position deleted." });
}

export async function saveOfficeholderAction(fd: FormData) {
  const u = await requirePermission("positions.manage");
  const back = "/admin/positions";
  const positionId = Number(fd.get("positionId"));
  const name = s(fd, "name");
  if (!name || !s(fd, "termStart")) go(back, { error: "Name and term start are required." });
  const photo = await upload(fd, "photo", "image", back);
  const id = opt(fd, "id");
  const data = {
    positionId, name, bio: s(fd, "bio"), statement: s(fd, "statement"), achievements: s(fd, "achievements"), priorities: s(fd, "priorities"), email: opt(fd, "email"), phone: opt(fd, "phone"),
    contactApproved: bool(fd, "contactApproved"), featured: bool(fd, "featured"), isCurrent: bool(fd, "isCurrent"),
    termStart: new Date(s(fd, "termStart")), termEnd: opt(fd, "termEnd") ? new Date(s(fd, "termEnd")) : null,
    ...(photo ? { photoUrl: photo } : {}),
  };
  if (id) await db.officeholder.update({ where: { id }, data });
  else await db.officeholder.create({ data });
  await audit(u.id, "OFFICEHOLDER_SAVED", "Position", String(positionId));
  revalidatePath("/leadership"); revalidatePath("/");
  go(back, { ok: "Officeholder saved." });
}

export async function removeOfficeholderAction(fd: FormData) {
  const u = await requirePermission("positions.manage");
  await db.officeholder.delete({ where: { id: s(fd, "id") } });
  await audit(u.id, "OFFICEHOLDER_REMOVED", "Officeholder", s(fd, "id"));
  revalidatePath("/leadership");
  go("/admin/positions", { ok: "Officeholder removed." });
}

// ───────────── Events ─────────────
export async function saveEventAction(fd: FormData) {
  const u = await requirePermission("events.manage");
  const back = "/admin/events";
  const title = s(fd, "title");
  if (!title || !s(fd, "startsAt") || !s(fd, "endsAt")) go(back, { error: "Title, start and end are required." });
  const startsAt = parseLocal(s(fd, "startsAt")), endsAt = parseLocal(s(fd, "endsAt"));
  if (endsAt <= startsAt) go(back, { error: "End must be after start." });
  const poster = await upload(fd, "poster", "image", back);
  const id = opt(fd, "id");
  const data = {
    title, description: s(fd, "description"), venue: s(fd, "venue"), organizer: s(fd, "organizer"),
    capacity: Number(fd.get("capacity")) || null, startsAt, endsAt,
    status: s(fd, "status") as "DRAFT" | "PUBLISHED", ...(poster ? { posterUrl: poster } : {}),
  };
  const ev = id ? await db.event.update({ where: { id }, data }) : await db.event.create({ data: { ...data, slug: uniqueSlug(title) } });
  await audit(u.id, "EVENT_SAVED", "Event", ev.id);
  revalidatePath("/events");
  go(back, { ok: "Event saved." });
}

export async function cancelEventAction(fd: FormData) {
  const u = await requirePermission("events.manage");
  const id = s(fd, "id"), reason = s(fd, "reason") || "No reason given.";
  const ev = await db.event.update({ where: { id }, data: { status: "CANCELLED", cancelReason: reason } });
  const rsvps = await db.eventRsvp.findMany({ where: { eventId: id, status: { not: "CANCELLED" } }, select: { userId: true } });
  await notifyUsers(rsvps.map((r) => r.userId), { title: `Event cancelled: ${ev.title}`, body: `Reason: ${reason}`, link: `/events/${id}` });
  await audit(u.id, "EVENT_CANCELLED", "Event", id);
  revalidatePath("/events");
  go(`/admin/events/${id}`, { ok: `Event cancelled. ${rsvps.length} attendee(s) notified.` });
}

/** Past events can be removed only when no student RSVP history would be lost. */
export async function deleteEventAction(fd: FormData) {
  const u = await requirePermission("events.manage");
  const id = s(fd, "id");
  const ev = await db.event.findUniqueOrThrow({ where: { id } });
  if (ev.endsAt >= new Date() && ev.status !== "CANCELLED")
    go("/admin/events", { error: "Only past or cancelled events can be deleted." });
  const registrations = await db.eventRsvp.count({ where: { eventId: id } });
  if (registrations > 0)
    go("/admin/events", { error: "This event has student registration records. Keep it for record-keeping; do not delete it." });
  await db.event.delete({ where: { id } });
  await audit(u.id, "EVENT_DELETED", "Event", id);
  revalidatePath("/events"); revalidatePath("/admin/events"); revalidatePath("/");
  go("/admin/events", { ok: "Past event deleted." });
}

export async function toggleAttendanceAction(fd: FormData) {
  await requirePermission("events.manage");
  const r = await db.eventRsvp.findUniqueOrThrow({ where: { id: s(fd, "rsvpId") } });
  await db.eventRsvp.update({ where: { id: r.id }, data: { attended: !r.attended } });
  revalidatePath(`/admin/events/${r.eventId}`);
}

export async function addEventPhotoAction(fd: FormData) {
  await requirePermission("events.manage");
  const eventId = s(fd, "eventId"), back = `/admin/events/${eventId}`;
  const url = await upload(fd, "photo", "image", back);
  if (!url) go(back, { error: "Choose an image." });
  await db.eventPhoto.create({ data: { eventId, url, caption: opt(fd, "caption") } });
  revalidatePath(`/events/${eventId}`);
  go(back, { ok: "Photo added to gallery." });
}

// ───────────── Announcements ─────────────
export async function saveAnnouncementAction(fd: FormData) {
  const u = await requirePermission("announcements.manage");
  const title = s(fd, "title"), body = s(fd, "body");
  if (!title || !body) go("/admin/announcements", { error: "Title and body are required." });
  const category = s(fd, "category") as "OFFICIAL" | "EMERGENCY" | "ACADEMIC" | "WELFARE" | "ACTIVITY" | "ACHIEVEMENT" | "MEETING";
  const back = "/admin/announcements";
  const image = await upload(fd, "image", "image", back);
  const document = await upload(fd, "document", "document", back);
  const publish = bool(fd, "publish");
  const id = opt(fd, "id");
  const existing = id ? await db.announcement.findUnique({ where: { id } }) : null;
  const firstPublish = publish && !existing?.publishedAt;
  const data = {
    title, body, category, isPinned: bool(fd, "isPinned"),
    publishedAt: publish ? existing?.publishedAt ?? new Date() : null,
    imageUrl: bool(fd, "removeImage") ? null : image ?? existing?.imageUrl ?? null,
    documentUrl: bool(fd, "removeDocument") ? null : document ?? existing?.documentUrl ?? null,
  };
  const a = id ? await db.announcement.update({ where: { id }, data }) : await db.announcement.create({ data: { ...data, slug: uniqueSlug(title) } });
  await audit(u.id, "ANNOUNCEMENT_SAVED", "Announcement", a.id);
  if (firstPublish) await notifyAll({ title: `${category === "EMERGENCY" ? "URGENT: " : ""}${title}`, body: body.slice(0, 200), link: `/news/${a.slug}` });
  revalidatePath("/news"); revalidatePath("/");
  go("/admin/announcements", { ok: publish ? "Published." : "Saved as draft." });
}

export async function deleteAnnouncementAction(fd: FormData) {
  const u = await requirePermission("announcements.manage");
  await db.announcement.delete({ where: { id: s(fd, "id") } });
  await audit(u.id, "ANNOUNCEMENT_DELETED", "Announcement", s(fd, "id"));
  revalidatePath("/news"); revalidatePath("/");
  go("/admin/announcements", { ok: "Deleted." });
}

// ───────────── Fundraising ─────────────
export async function saveCampaignAction(fd: FormData) {
  const u = await requirePermission("campaigns.manage");
  const back = "/admin/campaigns";
  const title = s(fd, "title"), target = Number(fd.get("target"));
  if (!title || !(target > 0) || !s(fd, "deadline")) go(back, { error: "Title, target and deadline are required." });
  const cover = await upload(fd, "cover", "image", back);
  const id = opt(fd, "id");
  const data = {
    title, objective: s(fd, "objective"), reason: s(fd, "reason"), target, deadline: parseLocal(s(fd, "deadline")),
    status: s(fd, "status") as "DRAFT", ...(cover ? { coverUrl: cover } : {}),
  };
  const c = id ? await db.campaign.update({ where: { id }, data }) : await db.campaign.create({ data: { ...data, slug: uniqueSlug(title) } });
  await audit(u.id, "CAMPAIGN_SAVED", "Campaign", c.id);
  revalidatePath("/fundraising");
  go(back, { ok: "Campaign saved." });
}

/** Delete only campaigns with absolutely no donation records (including pending payments). */
export async function deleteCampaignAction(fd: FormData) {
  const u = await requirePermission("campaigns.manage");
  const back = "/admin/campaigns";
  const id = s(fd, "id");
  if (!id) go(back, { error: "Choose a campaign to delete." });

  const campaign = await db.campaign.findUnique({ where: { id }, select: { id: true, title: true } });
  if (!campaign) go(back, { error: "Campaign not found." });

  // Keep every donation record, including pending/failed attempts, for financial traceability.
  const donationCount = await db.donation.count({ where: { campaignId: id } });
  if (donationCount > 0)
    go(back, { error: "This campaign has donation records and cannot be deleted. Close it instead." });

  // Campaign updates are removed by the CampaignUpdate cascade relation.
  await db.campaign.delete({ where: { id } });
  await audit(u.id, "CAMPAIGN_DELETED", "Campaign", id, { title: campaign.title });
  revalidatePath("/fundraising");
  revalidatePath("/admin/campaigns");
  revalidatePath("/");
  go(back, { ok: "Empty test campaign deleted." });
}

export async function addCampaignUpdateAction(fd: FormData) {
  const u = await requirePermission("campaigns.manage");
  const campaignId = s(fd, "campaignId");
  const c = await db.campaign.findUniqueOrThrow({ where: { id: campaignId } });
  await db.campaignUpdate.create({ data: { campaignId, title: s(fd, "title"), body: s(fd, "body") } });
  // Tell registered donors (not anonymous ones, whose identity we choose not to use).
  const donors = await db.donation.findMany({ where: { campaignId, status: "CONFIRMED", userId: { not: null }, isAnonymous: false }, select: { userId: true }, distinct: ["userId"] });
  await notifyUsers(donors.map((d) => d.userId!), { title: `Update: ${c.title}`, body: s(fd, "title"), link: `/fundraising/${c.slug}` });
  await audit(u.id, "CAMPAIGN_UPDATE_POSTED", "Campaign", campaignId);
  revalidatePath(`/fundraising/${c.slug}`);
  go(`/admin/campaigns`, { ok: "Update posted." });
}

/** For bank deposits / cash received outside the gateway. Recorded with who entered it; shows in the audit log. */
export async function recordManualDonationAction(fd: FormData) {
  const u = await requirePermission("finance.manage");
  const amount = Number(fd.get("amount"));
  if (!(amount > 0)) go("/admin/campaigns", { error: "Enter a valid amount." });
  const d = await db.donation.create({
    data: {
      campaignId: s(fd, "campaignId"), amount, status: "CONFIRMED", confirmedAt: new Date(), channel: s(fd, "channel") === "CASH" ? "CASH_MANUAL" : "BANK_MANUAL",
      txRef: `MANUAL-${randomCode(10)}`, providerRef: opt(fd, "reference"), donorName: bool(fd, "anonymous") ? null : opt(fd, "donorName"),
      isAnonymous: bool(fd, "anonymous"), consentToAcknowledge: bool(fd, "consent"), recordedById: u.id,
    },
  });
  await audit(u.id, "DONATION_RECORDED_MANUALLY", "Donation", d.id, { amount });
  go("/admin/campaigns", { ok: "Donation recorded." });
}

// ───────────── Elections ─────────────

/** Create a fresh ballot containing only candidates tied for the lead in a closed election position. */
export async function createElectionRunoffAction(fd: FormData) {
  const actor = await requirePermission("elections.manage");
  const electionId = s(fd, "electionId");
  const opensAt = parseLocal(s(fd, "opensAt"));
  const closesAt = parseLocal(s(fd, "closesAt"));
  const back = `/admin/elections/${electionId}`;
  if (!s(fd, "opensAt") || !s(fd, "closesAt") || closesAt <= opensAt || opensAt <= new Date())
    go(back, { error: "Choose a future opening time and a closing time after it." });

  const source = await db.election.findUnique({
    where: { id: electionId },
    include: { positions: { include: { position: true, candidates: { where: { status: "APPROVED" } } } } },
  });
  if (!source || !source.isPublished || source.closesAt > new Date() || !source.resultsPublishedAt)
    go(back, { error: "A run-off can only be created after a published election has closed and its results have been officially released." });
  if (!source.semesterId)
    go(back, { error: "This election has no saved semester roster. A run-off cannot be created safely." });

  const tied: Array<{ ep: (typeof source.positions)[number]; leaders: (typeof source.positions)[number]["candidates"] }> = [];
  for (const ep of source.positions) {
    const result = await tally(ep.id);
    const highest = Math.max(0, ...ep.candidates.map((candidate) => result.counts.get(candidate.id) ?? 0));
    const leaders = ep.candidates.filter((candidate) => highest > 0 && (result.counts.get(candidate.id) ?? 0) === highest);
    if (leaders.length > 1) tied.push({ ep, leaders });
  }
  if (!tied.length) go(back, { error: "There are no tied positions requiring a run-off." });

  const title = `Run-off: ${source.title}`;
  const existing = await db.election.findFirst({ where: { title, description: { contains: `Original election: ${source.id}` } } });
  if (existing) go(back, { error: `A run-off election already exists: ${existing.title}. Open it from the Elections administration list.` });

  const runoff = await db.$transaction(async (tx) => {
    const created = await tx.election.create({
      data: {
        title,
        description: `Run-off election for tied positions from “${source.title}”. Original election: ${source.id}. Only candidates tied for the highest vote count are included. Students vote again; the original ballots remain unchanged.`,
        opensAt, closesAt, isPublished: true, isDemo: source.isDemo,
        guidelinesUrl: source.guidelinesUrl, semesterId: source.semesterId,
      },
    });
    for (const { ep, leaders } of tied) {
      const newPosition = await tx.electionPosition.create({
        data: { electionId: created.id, positionId: ep.positionId, faculty: ep.faculty },
      });
      await tx.candidate.createMany({
        data: leaders.map((candidate) => ({
          electionPositionId: newPosition.id,
          userId: candidate.userId,
          name: candidate.name,
          photoUrl: candidate.photoUrl,
          manifesto: candidate.manifesto,
          status: "APPROVED" as const,
        })),
      });
    }
    await tx.auditLog.create({
      data: { actorId: actor.id, action: "ELECTION_RUNOFF_CREATED", entity: "Election", entityId: created.id, meta: { originalElectionId: source.id, tiedPositionIds: tied.map(({ ep }) => ep.id), candidateCount: tied.reduce((n, x) => n + x.leaders.length, 0) } },
    });
    return created;
  });
  revalidatePath("/admin/elections");
  revalidatePath("/elections");
  revalidatePath("/elections/results");
  go(`/admin/elections/${runoff.id}`, { ok: "Run-off created with only the tied candidates. Review its dates and ballot before voting begins." });
}

/** Only an unpublished, not-yet-opened election with no voting data may be deleted. */
export async function deleteElectionAction(fd: FormData) {
  const u = await requirePermission("elections.manage");
  const id = s(fd, "id");
  const e = await db.election.findUniqueOrThrow({ where: { id } });
  if (e.isPublished || e.opensAt <= new Date())
    go("/admin/elections", { error: "Published or past elections are retained for transparency and audit purposes." });
  const [votes, ballots] = await Promise.all([
    db.voteRecord.count({ where: { electionPosition: { electionId: id } } }),
    db.ballot.count({ where: { electionPosition: { electionId: id } } }),
  ]);
  if (votes > 0 || ballots > 0)
    go("/admin/elections", { error: "This election contains voting records and cannot be deleted." });
  await db.election.delete({ where: { id } });
  await audit(u.id, "ELECTION_DELETED", "Election", id);
  revalidatePath("/elections"); revalidatePath("/admin/elections");
  go("/admin/elections", { ok: "Unpublished draft election deleted." });
}

export async function saveElectionAction(fd: FormData) {
  const u = await requirePermission("elections.manage");
  const title = s(fd, "title");
  if (!title || !s(fd, "opensAt") || !s(fd, "closesAt")) go("/admin/elections", { error: "Title, opening and closing times are required." });
  const opensAt = parseLocal(s(fd, "opensAt")), closesAt = parseLocal(s(fd, "closesAt"));
  if (closesAt <= opensAt) go("/admin/elections", { error: "Closing must be after opening." });
  const id = opt(fd, "id");
  if (id) {
    const existing = await db.election.findUniqueOrThrow({ where: { id } });
    // The roster snapshot is immutable once an election is created.
    if (existing.semesterId === null) go(`/admin/elections/${id}`, { error: "This older election has no semester roster snapshot. Create a new election after activating the current semester register." });
    if (new Date() >= existing.opensAt && existing.isPublished) go(`/admin/elections/${id}`, { error: "Voting has started: the election can no longer be edited." });
  }
  const data = { title, description: s(fd, "description"), opensAt, closesAt, isPublished: bool(fd, "isPublished"), guidelinesUrl: opt(fd, "guidelinesUrl") };
  let e;
  if (id) e = await db.election.update({ where: { id }, data });
  else {
    const semester = await db.studentSemester.findFirst({ where: { isCurrent: true } });
    if (!semester) go("/admin/elections", { error: "Upload and activate the current semester Student Registry before creating an election." });
    e = await db.election.create({ data: { ...data, semesterId: semester!.id } });
  }
  await audit(u.id, "ELECTION_SAVED", "Election", e.id);
  go(`/admin/elections/${e.id}`, { ok: "Election saved." });
}

async function assertEditable(electionId: string) {
  const e = await db.election.findUniqueOrThrow({ where: { id: electionId } });
  if (e.isPublished && new Date() >= e.opensAt) go(`/admin/elections/${electionId}`, { error: "Voting has started: ballot is frozen." });
}

export async function addElectionPositionAction(fd: FormData) {
  const u = await requirePermission("elections.manage");
  const electionId = s(fd, "electionId");
  await assertEditable(electionId);
  const positionId = Number(fd.get("positionId"));
  const exists = await db.electionPosition.findUnique({ where: { electionId_positionId: { electionId, positionId } } });
  if (exists) go(`/admin/elections/${electionId}`, { error: "Position already on this ballot." });
  const pos = await db.position.findUniqueOrThrow({ where: { id: positionId } });
  await db.electionPosition.create({ data: { electionId, positionId, faculty: pos.faculty } });
  await audit(u.id, "ELECTION_POSITION_ADDED", "Election", electionId, { positionId });
  go(`/admin/elections/${electionId}`, { ok: "Position added." });
}

export async function removeElectionPositionAction(fd: FormData) {
  const u = await requirePermission("elections.manage");
  const ep = await db.electionPosition.findUniqueOrThrow({ where: { id: s(fd, "id") } });
  await assertEditable(ep.electionId);
  await db.electionPosition.delete({ where: { id: ep.id } });
  await audit(u.id, "ELECTION_POSITION_REMOVED", "Election", ep.electionId);
  go(`/admin/elections/${ep.electionId}`, { ok: "Position removed." });
}

export async function saveCandidateAction(fd: FormData) {
  const u = await requirePermission("elections.manage");
  const ep = await db.electionPosition.findUniqueOrThrow({ where: { id: s(fd, "electionPositionId") } });
  const back = `/admin/elections/${ep.electionId}`;
  await assertEditable(ep.electionId);
  if (!s(fd, "name")) go(back, { error: "Candidate name is required." });
  const photo = await upload(fd, "photo", "image", back);
  const c = await db.candidate.create({
    data: { electionPositionId: ep.id, name: s(fd, "name"), manifesto: s(fd, "manifesto"), photoUrl: photo, status: "PENDING" },
  });
  await audit(u.id, "CANDIDATE_ADDED", "Candidate", c.id);
  go(back, { ok: "Candidate added (pending approval)." });
}

export async function setCandidateStatusAction(fd: FormData) {
  const u = await requirePermission("elections.manage");
  const c = await db.candidate.findUniqueOrThrow({ where: { id: s(fd, "id") }, include: { electionPosition: true } });
  await assertEditable(c.electionPosition.electionId);
  const status = s(fd, "status") as "APPROVED" | "REJECTED" | "PENDING";
  await db.candidate.update({ where: { id: c.id }, data: { status } });
  await audit(u.id, `CANDIDATE_${status}`, "Candidate", c.id);
  go(`/admin/elections/${c.electionPosition.electionId}`, { ok: "Candidate updated." });
}

export async function removeCandidateAction(fd: FormData) {
  const u = await requirePermission("elections.manage");
  const c = await db.candidate.findUniqueOrThrow({ where: { id: s(fd, "id") }, include: { electionPosition: true } });
  await assertEditable(c.electionPosition.electionId);
  await db.candidate.delete({ where: { id: c.id } });
  await audit(u.id, "CANDIDATE_REMOVED", "Candidate", c.id);
  go(`/admin/elections/${c.electionPosition.electionId}`, { ok: "Candidate removed." });
}

/** Step 1: a commissioner reviews the aggregate tallies and attests they are correct. */
export async function verifyResultsAction(fd: FormData) {
  const u = await requirePermission("elections.manage");
  const id = s(fd, "id");
  const e = await db.election.findUniqueOrThrow({ where: { id } });
  if (phaseOf(e) !== "CLOSED") go(`/admin/elections/${id}`, { error: "Election is not closed yet." });
  await db.election.update({ where: { id }, data: { resultsVerifiedAt: new Date(), resultsVerifiedById: u.id } });
  await audit(u.id, "RESULTS_VERIFIED", "Election", id);
  go(`/admin/elections/${id}`, { ok: "Results verified. They can now be published." });
}

/** Step 2: publish. Requires a DIFFERENT person than the verifier (two-person rule). */
export async function publishResultsAction(fd: FormData) {
  const u = await requirePermission("elections.manage");
  const id = s(fd, "id");
  const e = await db.election.findUniqueOrThrow({ where: { id } });
  if (phaseOf(e) !== "CLOSED" || !e.resultsVerifiedAt) go(`/admin/elections/${id}`, { error: "Results must be verified first." });
  if (e.resultsVerifiedById === u.id) go(`/admin/elections/${id}`, { error: "A second commissioner must publish (two-person rule)." });
  await db.election.update({ where: { id }, data: { resultsPublishedAt: new Date() } });
  await audit(u.id, "RESULTS_PUBLISHED", "Election", id);
  await notifyAll({ title: `Results published: ${e.title}`, body: "Verified results are now available.", link: `/elections/${id}` });
  go(`/admin/elections/${id}`, { ok: "Results published." });
}

// ───────────── Documents & finance ─────────────
export async function saveDocumentAction(fd: FormData) {
  const u = await requirePermission("documents.manage");
  const back = "/admin/documents";
  const url = (await upload(fd, "file", "document", back)) ?? opt(fd, "fileUrl");
  if (!s(fd, "title") || !url) go(back, { error: "Title and a PDF (or link) are required." });
  const d = await db.document.create({
    data: { title: s(fd, "title"), description: s(fd, "description"), category: s(fd, "category") as "POLICY", fileUrl: url, isPublic: bool(fd, "isPublic") },
  });
  await audit(u.id, "DOCUMENT_ADDED", "Document", d.id);
  revalidatePath("/documents");
  go(back, { ok: "Document added." });
}

export async function deleteDocumentAction(fd: FormData) {
  const u = await requirePermission("documents.manage");
  await db.document.delete({ where: { id: s(fd, "id") } });
  await audit(u.id, "DOCUMENT_DELETED", "Document", s(fd, "id"));
  revalidatePath("/documents");
  go("/admin/documents", { ok: "Document deleted." });
}

export async function saveReportAction(fd: FormData) {
  const u = await requirePermission("finance.manage");
  const r = await db.financialReport.create({ data: { title: s(fd, "title"), period: s(fd, "period") } });
  await audit(u.id, "REPORT_CREATED", "FinancialReport", r.id);
  go("/admin/finance", { ok: "Report created. Add its lines, then approve." });
}

export async function addFinanceLineAction(fd: FormData) {
  const u = await requirePermission("finance.manage");
  const r = await db.financialReport.findUniqueOrThrow({ where: { id: s(fd, "reportId") } });
  if (r.approvedAt) go("/admin/finance", { error: "Approved reports are locked." });
  const amount = Number(fd.get("amount"));
  if (!s(fd, "label") || !(amount > 0)) go("/admin/finance", { error: "Label and positive amount required." });
  await db.financialLine.create({ data: { reportId: r.id, type: s(fd, "type") as "INCOME", label: s(fd, "label"), amount } });
  await audit(u.id, "REPORT_LINE_ADDED", "FinancialReport", r.id);
  go("/admin/finance", { ok: "Line added." });
}

export async function approveReportAction(fd: FormData) {
  const u = await requirePermission("finance.manage");
  const id = s(fd, "id");
  await db.financialReport.update({ where: { id }, data: { approvedAt: new Date(), approvedBy: s(fd, "approvedBy") || u.name } });
  await audit(u.id, "REPORT_APPROVED", "FinancialReport", id);
  revalidatePath("/transparency");
  go("/admin/finance", { ok: "Report approved and published." });
}

// ───────────── Feedback ─────────────
export async function updateFeedbackAction(fd: FormData) {
  const u = await requirePermission("feedback.review");
  const id = s(fd, "id");
  const f = await db.feedback.findUniqueOrThrow({ where: { id } });
  if (f.confidential && !can(u.role, "feedback.confidential")) go("/admin/feedback", { error: "Confidential item." });
  await db.feedback.update({
    where: { id }, data: { status: s(fd, "status") as "RECEIVED", publicResponse: opt(fd, "publicResponse"), internalNotes: opt(fd, "internalNotes") },
  });
  if (f.submitterId && !f.isAnonymous)
    await notifyUsers([f.submitterId], { title: `Update on ${f.referenceNo}`, body: `Status: ${s(fd, "status").replace("_", " ")}`, link: `/feedback/track?ref=${f.referenceNo}` });
  await audit(u.id, "FEEDBACK_UPDATED", "Feedback", id); // never log the content
  go(`/admin/feedback/${id}`, { ok: "Updated." });
}

// ───────────── Users & registry ─────────────
export async function setUserRoleAction(fd: FormData) {
  const u = await requirePermission("users.manage");
  const id = s(fd, "id"), role = s(fd, "role") as Role;
  if (!(role in Role)) go("/admin/users", { error: "Invalid role." });
  if (id === u.id) go("/admin/users", { error: "You cannot change your own role." });
  await db.user.update({ where: { id }, data: { role } });
  await audit(u.id, "ROLE_CHANGED", "User", id, { role });
  go("/admin/users", { ok: "Role updated." });
}

export async function toggleUserActiveAction(fd: FormData) {
  const u = await requirePermission("users.manage");
  const id = s(fd, "id");
  if (id === u.id) go("/admin/users", { error: "You cannot deactivate yourself." });
  const t = await db.user.findUniqueOrThrow({ where: { id } });
  await db.user.update({ where: { id }, data: { isActive: !t.isActive } });
  await audit(u.id, t.isActive ? "USER_DEACTIVATED" : "USER_REACTIVATED", "User", id);
  go("/admin/users", { ok: "Updated." });
}

/** Manual verification when a student's reg number wasn't in the imported registry (e.g. typo, late enrolment). */
export async function verifyStudentAction(fd: FormData) {
  const u = await requirePermission("users.manage");
  const id = s(fd, "id");
  await db.user.update({ where: { id }, data: { studentVerified: true } });
  await audit(u.id, "STUDENT_MANUALLY_VERIFIED", "User", id);
  go("/admin/users", { ok: "Student marked as verified." });
}

/** Paste CSV: regNumber,fullName,faculty,programme. Then re-matches existing unverified accounts. */
function parseRegistryRows(raw: string) {
  const firstLine = raw.split(/\r?\n/, 1)[0] ?? "";
  const delimiter = firstLine.includes("\t") ? "\t" : ",";
  const rows: string[][] = [];
  let cells: string[] = [];
  let value = "";
  let quoted = false;
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (ch === '"' && quoted && raw[i + 1] === '"') { value += '"'; i++; }
    else if (ch === '"') quoted = !quoted;
    else if (ch === delimiter && !quoted) { cells.push(value.trim()); value = ""; }
    else if ((ch === "\n" || ch === "\r") && !quoted) {
      if (ch === "\r" && raw[i + 1] === "\n") i++;
      cells.push(value.trim());
      if (cells.some((cell) => cell.length > 0)) rows.push(cells);
      cells = []; value = "";
    } else value += ch;
  }
  cells.push(value.trim());
  if (cells.some((cell) => cell.length > 0)) rows.push(cells);
  return rows;
}

/**
 * Accepts the existing four-column registry format and the Engineering five-column
 * export: Programme, Registration Number, Last Name, First Name, Gender.
 * Gender is intentionally ignored; the programme is never inferred from the
 * registration-number prefix because students may have changed programmes.
 */
function parseRegistryUpload(raw: string) {
  const parsed = parseRegistryRows(raw);
  if (!parsed.length) return [];
  const header = parsed[0].map((cell) => cell.trim().toLocaleLowerCase().replace(/[^a-z]/g, ""));
  const programmeIndex = header.findIndex((cell) => cell === "programme");
  const regIndex = header.findIndex((cell) => cell === "registrationnumber" || cell === "regnumber");
  const lastNameIndex = header.findIndex((cell) => cell === "lastname" || cell === "surname");
  const firstNameIndex = header.findIndex((cell) => cell === "firstname" || cell === "givenname");

  if ([programmeIndex, regIndex, lastNameIndex, firstNameIndex].every((index) => index >= 0)) {
    return parsed.slice(1).filter((row) => row.some((cell) => cell.trim())).map((row) => [
      row[regIndex] ?? "",
      [row[lastNameIndex], row[firstNameIndex]].filter(Boolean).join(" "),
      "School of Engineering",
      row[programmeIndex] ?? "",
    ]);
  }

  // Backward-compatible format: registration number, full name, faculty/school, programme.
  return parsed.filter((row) => row[0] && !(row[0].toLowerCase().includes("reg") && (row[1] ?? "").toLowerCase().includes("name")));
}

/** Imports an immutable semester snapshot and atomically switches the active voting roster. */
export async function importRegistryAction(fd: FormData) {
  const u = await requirePermission("registry.manage");
  const back = "/admin/registry";
  const label = s(fd, "semesterName").replace(/\s+/g, " ");
  if (label.length < 5 || label.length > 100) go(back, { error: "Enter a clear semester name, for example 2026-2027 D Semester 1." });

  const uploadedFile = fd.get("registryFile");
  const csvText = uploadedFile instanceof File && uploadedFile.size > 0 ? await uploadedFile.text() : s(fd, "csv");
  const rows = parseRegistryUpload(csvText);
  if (!rows.length) go(back, { error: "No student rows found. Choose a CSV file or paste CSV/tab-separated rows." });
  const seen = new Set<string>();
  const cleaned: { regNumber: string; fullName: string; faculty: string; programme: string }[] = [];
  for (let i = 0; i < rows.length; i++) {
    const [reg, fullName, faculty, programme] = rows[i];
    const regNumber = (reg ?? "").replace(/\s+/g, "").toUpperCase();
    const cleanName = (fullName ?? "").replace(/\s+/g, " ");
    const cleanFaculty = (faculty ?? "").replace(/\s+/g, " ");
    const cleanProgramme = (programme ?? "").replace(/\s+/g, " ");
    if (!regNumber || !cleanName || !cleanFaculty || !cleanProgramme || rows[i].length < 4)
      go(back, { error: `Row ${i + 1} is incomplete. Every row needs registration number, full name, faculty/school and programme.` });
    if (seen.has(regNumber)) go(back, { error: `Duplicate registration number in the uploaded file: ${regNumber}. Correct the file and upload again.` });
    seen.add(regNumber);
    cleaned.push({ regNumber, fullName: cleanName, faculty: cleanFaculty, programme: cleanProgramme });
  }
  if (await db.studentSemester.findUnique({ where: { label } }))
    go(back, { error: "That semester name already exists. Use a new label; historical semesters cannot be overwritten." });

  const normalise = (value: string) => value.trim().replace(/\s+/g, " ").toLocaleLowerCase();
  try {
    await db.$transaction(async (tx) => {
      const current = await tx.studentSemester.findFirst({ where: { isCurrent: true } });
      if (current) await tx.studentSemester.update({ where: { id: current.id }, data: { isCurrent: false, closedAt: new Date() } });

      const semester = await tx.studentSemester.create({ data: { label } });
      for (let offset = 0; offset < cleaned.length; offset += 200) {
        await tx.studentSemesterStudent.createMany({
          data: cleaned.slice(offset, offset + 200).map((student) => ({ ...student, semesterId: semester.id })),
        });
      }

      // Deactivate old live rows, then bulk-upsert this semester's current roster.
      await tx.studentRegistry.updateMany({ data: { active: false } });
      for (let offset = 0; offset < cleaned.length; offset += 100) {
        const batch = cleaned.slice(offset, offset + 100);
        const values = batch.map((student) => Prisma.sql`(${randomBytes(12).toString("hex")}, ${student.regNumber}, ${student.fullName}, ${student.faculty}, ${student.programme}, true, CURRENT_TIMESTAMP)`);
        await tx.$executeRaw(Prisma.sql`
          INSERT INTO "StudentRegistry" ("id", "regNumber", "fullName", "faculty", "programme", "active", "createdAt")
          VALUES ${Prisma.join(values)}
          ON CONFLICT ("regNumber") DO UPDATE SET
            "fullName" = EXCLUDED."fullName",
            "faculty" = EXCLUDED."faculty",
            "programme" = EXCLUDED."programme",
            "active" = true
        `);
      }

      // Existing accounts are reconciled in bulk; email verification is not granted here.
      const accounts = await tx.user.findMany({ where: { regNumber: { not: null } }, select: { id: true, regNumber: true, name: true, programme: true, email: true } });
      const byReg = new Map(cleaned.map((student) => [student.regNumber, student]));
      const verifiedIds: string[] = [];
      for (const account of accounts) {
        const reg = account.regNumber?.trim().toUpperCase();
        const student = reg ? byReg.get(reg) : undefined;
        if (student && sameStudentName(account.name, student.fullName) &&
            sameProgramme(account.programme ?? "", student.programme) &&
            account.email === studentEmailFromRegNumber(reg!)) verifiedIds.push(account.id);
      }
      await tx.user.updateMany({ where: { regNumber: { not: null } }, data: { studentVerified: false } });
      for (let offset = 0; offset < verifiedIds.length; offset += 500) {
        await tx.user.updateMany({ where: { id: { in: verifiedIds.slice(offset, offset + 500) } }, data: { studentVerified: true } });
      }

      // Attach only untouched, upcoming legacy drafts once. Elections with voting history are never reassigned.
      const legacyDrafts = await tx.election.findMany({
        where: { semesterId: null, isPublished: false, opensAt: { gte: new Date() } },
        select: { id: true },
      });
      for (const election of legacyDrafts) {
        const voteCount = await tx.voteRecord.count({ where: { electionPosition: { electionId: election.id } } });
        const ballotCount = await tx.ballot.count({ where: { electionPosition: { electionId: election.id } } });
        if (voteCount === 0 && ballotCount === 0)
          await tx.election.update({ where: { id: election.id }, data: { semesterId: semester.id } });
      }

      await tx.auditLog.create({
        data: { actorId: u.id, action: "SEMESTER_REGISTRY_IMPORTED", entity: "StudentSemester", entityId: semester.id, meta: { label, rows: cleaned.length } },
      });
    }, { maxWait: 10_000, timeout: 120_000 });
  } catch (error) {
    console.error("[semester registry import]", error);
    go(back, { error: "The semester import could not be completed. No partial roster should be used. Check that the semester name is unique and try again." });
  }
  revalidatePath("/admin/registry");
  revalidatePath("/admin/registry/email-verification");
  revalidatePath("/admin/elections");
  revalidatePath("/elections");
  go(back, { ok: `Semester roster “${label}” activated with ${cleaned.length} students. Previous semester records have been archived.` });
}


/** Append one year group to the active semester roster without creating or replacing a semester. */
export async function appendRegistryYearGroupAction(fd: FormData) {
  const admin = await requirePermission("registry.manage");
  const back = "/admin/registry";
  const yearOfStudy = Number(s(fd, "yearOfStudy"));
  if (!Number.isInteger(yearOfStudy) || yearOfStudy < 1 || yearOfStudy > 5)
    go(back, { error: "Select a valid year of study (Year 1 to Year 5)." });

  const uploadedFile = fd.get("registryFile");
  const csvText = uploadedFile instanceof File && uploadedFile.size > 0 ? await uploadedFile.text() : s(fd, "csv");
  const rows = parseRegistryUpload(csvText);
  if (!rows.length) go(back, { error: "No student rows found. Choose a CSV file or paste CSV/tab-separated rows." });

  const seen = new Set<string>();
  const cleaned: { regNumber: string; fullName: string; faculty: string; programme: string; yearOfStudy: number }[] = [];
  for (let i = 0; i < rows.length; i++) {
    const [reg, fullName, faculty, programme] = rows[i];
    const regNumber = (reg ?? "").replace(/\s+/g, "").toUpperCase();
    const cleanName = (fullName ?? "").replace(/\s+/g, " ");
    const cleanFaculty = (faculty ?? "").replace(/\s+/g, " ");
    const cleanProgramme = (programme ?? "").replace(/\s+/g, " ");
    if (!regNumber || !cleanName || !cleanFaculty || !cleanProgramme || rows[i].length < 4)
      go(back, { error: `Row ${i + 1} is incomplete. Every row needs registration number, full name, faculty/school and programme.` });
    if (seen.has(regNumber)) go(back, { error: `Duplicate registration number in this upload: ${regNumber}.` });
    seen.add(regNumber);
    cleaned.push({ regNumber, fullName: cleanName, faculty: cleanFaculty, programme: cleanProgramme, yearOfStudy });
  }

  const current = await db.studentSemester.findFirst({ where: { isCurrent: true } });
  if (!current) go(back, { error: "There is no active semester. Create the semester roster first, then append each year group to it." });
  const existing = await db.studentSemesterStudent.findMany({ where: { semesterId: current!.id, regNumber: { in: cleaned.map((x) => x.regNumber) } }, select: { regNumber: true, yearOfStudy: true } });
  const existingByReg = new Map(existing.map((x) => [x.regNumber, x.yearOfStudy]));
  const wrongYear = cleaned.find((x) => existingByReg.has(x.regNumber) && existingByReg.get(x.regNumber) !== null && existingByReg.get(x.regNumber) !== yearOfStudy);
  if (wrongYear) go(back, { error: `${wrongYear.regNumber} is already listed in Year ${existingByReg.get(wrongYear.regNumber)} of this semester. It cannot be added to Year ${yearOfStudy}.` });

  const additions = cleaned.filter((x) => !existingByReg.has(x.regNumber));
  const unassigned = cleaned.filter((x) => existingByReg.has(x.regNumber) && existingByReg.get(x.regNumber) === null);
  const normalise = (value: string) => value.trim().replace(/\s+/g, " ").toLocaleLowerCase();
  try {
    await db.$transaction(async (tx) => {
      if (additions.length) {
        await tx.studentSemesterStudent.createMany({ data: additions.map((student) => ({ ...student, semesterId: current!.id })) });
      }
      if (unassigned.length) {
        await tx.studentSemesterStudent.updateMany({
          where: { semesterId: current!.id, regNumber: { in: unassigned.map((x) => x.regNumber) }, yearOfStudy: null },
          data: { yearOfStudy },
        });
      }
      for (const student of cleaned) {
        await tx.studentRegistry.upsert({
          where: { regNumber: student.regNumber },
          create: { regNumber: student.regNumber, fullName: student.fullName, faculty: student.faculty, programme: student.programme, active: true },
          update: { fullName: student.fullName, faculty: student.faculty, programme: student.programme, active: true },
        });
      }
      const accounts = await tx.user.findMany({ where: { regNumber: { in: cleaned.map((x) => x.regNumber) } }, select: { id: true, regNumber: true, name: true, programme: true, email: true } });
      const byReg = new Map(cleaned.map((student) => [student.regNumber, student]));
      const verifiedIds = accounts.filter((account) => {
        const reg = account.regNumber?.trim().toUpperCase();
        const student = reg ? byReg.get(reg) : undefined;
        return !!student && normalise(account.name) === normalise(student.fullName) &&
          normalise(account.programme ?? "") === normalise(student.programme) && account.email === studentEmailFromRegNumber(reg!);
      }).map((account) => account.id);
      if (verifiedIds.length) await tx.user.updateMany({ where: { id: { in: verifiedIds } }, data: { studentVerified: true } });
      await tx.auditLog.create({ data: { actorId: admin.id, action: "SEMESTER_REGISTRY_YEAR_APPENDED", entity: "StudentSemester", entityId: current!.id, meta: { label: current!.label, yearOfStudy, uploadedRows: cleaned.length, addedRows: additions.length, assignedExistingRows: unassigned.length, alreadyAssignedRows: cleaned.length - additions.length - unassigned.length } } });
    }, { maxWait: 10_000, timeout: 120_000 });
  } catch (error) {
    console.error("[semester registry year append]", error);
    go(back, { error: "The year-group upload could not be completed. No partial upload should be used. Check the file and try again." });
  }
  revalidatePath("/admin/registry");
  revalidatePath("/admin/registry/email-verification");
  revalidatePath("/admin/elections");
  revalidatePath("/elections");
  go(back, { ok: `Year ${yearOfStudy} uploaded to “${current!.label}”: ${additions.length} new students added, ${unassigned.length} existing students assigned to this year, and ${cleaned.length - additions.length - unassigned.length} already-listed students left unchanged. Other year groups and election snapshots were preserved.` });
}

export async function closeCurrentSemesterAction() {
  const u = await requirePermission("registry.manage");
  const current = await db.studentSemester.findFirst({ where: { isCurrent: true } });
  if (!current) go("/admin/registry", { error: "There is no active semester to close." });
  await db.$transaction(async (tx) => {
    await tx.studentSemester.update({ where: { id: current!.id }, data: { isCurrent: false, closedAt: new Date() } });
    await tx.studentRegistry.updateMany({ where: { active: true }, data: { active: false } });
    await tx.user.updateMany({ where: { studentVerified: true }, data: { studentVerified: false } });
    await tx.auditLog.create({ data: { actorId: u.id, action: "SEMESTER_REGISTRY_CLOSED", entity: "StudentSemester", entityId: current!.id, meta: { label: current!.label } } });
  });
  revalidatePath("/admin/registry");
  revalidatePath("/admin/registry/email-verification");
  revalidatePath("/elections");
  go("/admin/registry", { ok: `Semester “${current!.label}” closed and archived. Accounts and voting history were retained; elections already assigned to this roster keep their snapshot.` });
}


/** Send a one-time verification link to the MUST address derived from the official registration number. */
export async function sendStudentEmailVerificationAction(fd: FormData) {
  const admin = await requirePermission("registry.manage");
  const back = "/admin/registry/email-verification";
  const regNumber = s(fd, "regNumber").toUpperCase();
  if (!regNumber) go(back, { error: "Select a valid registration number." });
  if (!rateLimit(`student-email-verify:${admin.id}:${regNumber}`, 3, 60 * 60_000))
    go(back, { error: "You have sent too many links for this student. Try again later." });
  if (!mailConfigured()) go(back, { error: "Email delivery is not configured. Ask the website administrator to configure SMTP in Vercel." });
  const appUrl = process.env.APP_URL?.replace(/\/$/, "");
  if (!appUrl) go(back, { error: "APP_URL is not configured. Ask the website administrator to set it in Vercel." });

  const registry = await db.studentRegistry.findUnique({ where: { regNumber } });
  if (!registry?.active || !registry.programme)
    go(back, { error: "This student is not on the active official registry or has no programme recorded." });
  const user = await db.user.findUnique({ where: { regNumber } });
  if (!user) go(back, { error: "This student has not created a Student Council website account yet." });
  const normalise = (value: string) => value.trim().replace(/\s+/g, " ").toLocaleLowerCase();
  if (!sameStudentName(user.name, registry.fullName) || !sameProgramme(user.programme ?? "", registry.programme))
    go(back, { error: "The account name or programme does not match the official registry. Correct the account details before sending a link." });

  const email = studentEmailFromRegNumber(regNumber);
  const emailOwner = await db.user.findUnique({ where: { email } });
  if (emailOwner && emailOwner.id !== user.id)
    go(back, { error: "This generated MUST email is already attached to another account. An administrator must investigate." });
  if (user.email === email && user.emailVerifiedAt)
    go(back, { ok: email + " is already verified." });

  const token = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + 24 * 60 * 60_000);
  const tokenRow = await db.$transaction(async (tx) => {
    await tx.emailToken.updateMany({
      where: { userId: user.id, type: "VERIFY_EMAIL", usedAt: null },
      data: { expiresAt: new Date() },
    });
    await tx.user.update({
      where: { id: user.id },
      data: { email, emailVerifiedAt: null, studentVerified: true, faculty: registry.faculty, programme: registry.programme },
    });
    return tx.emailToken.create({
      data: { userId: user.id, tokenHash: sha256(token), type: "VERIFY_EMAIL", expiresAt },
    });
  });

  const sent = await sendMail(
    email,
    "Verify your MUST Student Council email",
    "Hello " + registry.fullName + ",\n\nThe MUST Student Council has requested verification of your official university email address.\n\nClick this link and then press \"Verify my email address\": " + appUrl + "/verify?token=" + token + "\n\nThis link is single-use and expires in 24 hours. If you did not request this, contact the Student Council.\n",
  );
  if (!sent) {
    await db.$transaction([
      db.emailToken.delete({ where: { id: tokenRow.id } }),
      db.user.updateMany({
        where: { id: user.id, email },
        data: { email: user.email, emailVerifiedAt: user.emailVerifiedAt },
      }),
    ]);
    go(back, { error: "The email could not be sent. Check the SMTP settings and try again." });
  }
  await audit(admin.id, "STUDENT_EMAIL_VERIFICATION_SENT", "User", user.id, { regNumber });
  go(back, { ok: "Verification link sent to " + email + ". It expires in 24 hours." });
}
