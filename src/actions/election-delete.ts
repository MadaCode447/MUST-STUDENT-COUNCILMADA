"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { requirePermission } from "@/lib/auth";
import { phaseOf } from "@/lib/elections";
import { go } from "@/lib/utils";

/**
 * Permanently deletes one election with its positions, candidates, vote records and ballots.
 * Rows are removed in a fixed order inside one transaction, so either everything goes or nothing does.
 * The audit log keeps only counts, never who voted for whom.
 */
export async function deleteElectionAction(fd: FormData) {
  const user = await requirePermission("elections.manage");
  const id = String(fd.get("id") ?? "");
  const back = `/admin/elections/${id}`;

  const e = await db.election.findUnique({ where: { id }, include: { positions: { select: { id: true } } } });
  if (!e) go("/admin/elections", { error: "That election no longer exists." });

  // A real election cannot be deleted while people are voting. Sample (demo) elections can.
  if (phaseOf(e) === "OPEN" && !e.isDemo) go(back, { error: "Voting is open right now, so this election cannot be deleted." });

  const typed = String(fd.get("confirmTitle") ?? "").trim().toLowerCase();
  if (typed !== e.title.trim().toLowerCase()) go(back, { error: "The title you typed does not match. Nothing was deleted." });

  const positionIds = e.positions.map((p) => p.id);
  const [votes, ballots] = await Promise.all([
    db.voteRecord.count({ where: { electionPositionId: { in: positionIds } } }),
    db.ballot.count({ where: { electionPositionId: { in: positionIds } } }),
  ]);

  await db.$transaction([
    db.ballot.deleteMany({ where: { electionPositionId: { in: positionIds } } }),
    db.voteRecord.deleteMany({ where: { electionPositionId: { in: positionIds } } }),
    db.candidate.deleteMany({ where: { electionPositionId: { in: positionIds } } }),
    db.electionPosition.deleteMany({ where: { electionId: id } }),
    db.election.delete({ where: { id } }),
  ]);

  await audit(user.id, "ELECTION_DELETED", "Election", id, { title: e.title, positions: positionIds.length, voteRecords: votes, ballots });
  revalidatePath("/admin/elections");
  revalidatePath("/elections");
  go("/admin/elections", { ok: `Election "${e.title}" was deleted.` });
}
