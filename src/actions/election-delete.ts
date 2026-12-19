"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { requirePermission } from "@/lib/auth";
import { go } from "@/lib/utils";

/**
 * Permanent deletion is restricted to unpublished future drafts with no voting data.
 * Published, started, closed, or result-bearing elections are retained for auditability.
 */
export async function deleteElectionAction(fd: FormData) {
  const user = await requirePermission("elections.manage");
  const id = String(fd.get("id") ?? "").trim();
  const back = `/admin/elections/${id}`;
  if (!id) go("/admin/elections", { error: "Choose an election." });

  const e = await db.election.findUnique({
    where: { id },
    include: { positions: { select: { id: true } } },
  });
  if (!e) go("/admin/elections", { error: "That election no longer exists." });

  if (e.isPublished || e.opensAt <= new Date() || e.resultsVerifiedAt || e.resultsPublishedAt) {
    go(back, { error: "Published, started, closed or verified elections are retained. They cannot be permanently deleted." });
  }

  const positionIds = e.positions.map((p) => p.id);
  const [votes, ballots] = await Promise.all([
    db.voteRecord.count({ where: { electionPositionId: { in: positionIds } } }),
    db.ballot.count({ where: { electionPositionId: { in: positionIds } } }),
  ]);
  if (votes > 0 || ballots > 0) go(back, { error: "This election contains voting records and cannot be deleted." });

  const typed = String(fd.get("confirmTitle") ?? "").trim().toLowerCase();
  if (typed !== e.title.trim().toLowerCase()) go(back, { error: "The title you typed does not match. Nothing was deleted." });

  await db.$transaction([
    db.candidate.deleteMany({ where: { electionPositionId: { in: positionIds } } }),
    db.electionPosition.deleteMany({ where: { electionId: id } }),
    db.election.delete({ where: { id } }),
  ]);

  await audit(user.id, "ELECTION_DRAFT_DELETED", "Election", id, { title: e.title, positions: positionIds.length });
  revalidatePath("/admin/elections");
  revalidatePath("/elections");
  go("/admin/elections", { ok: `Unpublished draft "${e.title}" was deleted.` });
}
