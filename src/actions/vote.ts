"use server";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { canVote, requireUser } from "@/lib/auth";
import { phaseOf } from "@/lib/elections";
import { rateLimit } from "@/lib/rate-limit";
import { go } from "@/lib/utils";

/**
 * Cast a full ballot. For every position the voter is eligible for, in ONE transaction:
 *   1. insert VoteRecord (voter, position)  -> unique key makes a second vote impossible, even under races
 *   2. insert Ballot (position, candidate)  -> no voter id, no timestamp, random uuid; skipped for abstentions
 * The choice is never written to the audit log, and nothing links a Ballot to a VoteRecord.
 */
export async function castVoteAction(fd: FormData) {
  const user = await requireUser();
  const electionId = String(fd.get("electionId") ?? "");
  const back = `/elections/${electionId}`;

  if (!rateLimit(`vote:${user.id}`, 10, 60_000)) go(back, { error: "Too many attempts." });
  if (!canVote(user) || !user.regNumber) go(back, { error: "Your account is not verified for voting." });

  // Re-check the official active registry on every ballot submission. A stale or manually
  // toggled studentVerified flag must never be sufficient to authorise a vote.
  const registryEntry = await db.studentRegistry.findUnique({ where: { regNumber: user.regNumber.trim().toUpperCase() } });
  if (!registryEntry?.active) go(back, { error: "Your registration is not on the current active Student Registry. Contact the Electoral Commission." });

  const election = await db.election.findUnique({
    where: { id: electionId },
    include: { positions: { include: { candidates: { where: { status: "APPROVED" }, select: { id: true } } } } },
  });
  if (!election || phaseOf(election) !== "OPEN") go(back, { error: "This election is not open." });

  const eligible = election.positions.filter((p) => !p.faculty || p.faculty === registryEntry.faculty);
  if (!eligible.length) go(back, { error: "You are not eligible for any position in this election." });
  if (fd.get("confirm") !== "on") go(back, { error: "Please tick the confirmation box. Votes cannot be changed." });

  try {
    await db.$transaction(async (tx) => {
      for (const p of eligible) {
        const choice = String(fd.get(`pos_${p.id}`) ?? "");
        if (choice && choice !== "ABSTAIN" && !p.candidates.some((c) => c.id === choice)) throw new Error("INVALID_CHOICE");
        await tx.voteRecord.create({ data: { electionPositionId: p.id, voterId: user.id } }); // throws P2002 if already voted
        if (choice && choice !== "ABSTAIN") await tx.ballot.create({ data: { electionPositionId: p.id, candidateId: choice } });
      }
    });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002")
      go(back, { error: "You have already voted in this election." });
    if ((e as Error).message === "INVALID_CHOICE") go(back, { error: "Invalid selection. Please try again." });
    console.error("[vote] failed", e);
    go(back, { error: "Something went wrong. Your vote was not recorded." });
  }
  await audit(user.id, "VOTE_CAST", "Election", electionId, { positions: eligible.length });
  go(back, { ok: "Your vote has been recorded. Thank you for participating." });
}
