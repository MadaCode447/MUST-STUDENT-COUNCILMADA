import "server-only";
import { db } from "./db";

export type ElectionPhase = "DRAFT" | "UPCOMING" | "OPEN" | "CLOSED";

export const phaseOf = (e: { isPublished: boolean; opensAt: Date; closesAt: Date }, now = new Date()): ElectionPhase =>
  !e.isPublished ? "DRAFT" : now < e.opensAt ? "UPCOMING" : now <= e.closesAt ? "OPEN" : "CLOSED";

/** Count active, verified accounts whose registration number is in the active official registry. */
export async function eligibleVoterCount(faculty?: string | null) {
  const registry = await db.studentRegistry.findMany({
    where: { active: true, ...(faculty ? { faculty } : {}) },
    select: { regNumber: true },
  });
  if (!registry.length) return 0;
  return db.user.count({
    where: {
      isActive: true,
      studentVerified: true,
      emailVerifiedAt: { not: null },
      regNumber: { in: registry.map((row) => row.regNumber) },
    },
  });
}

/** Aggregate tallies only. Never joins to voters. */
export async function tally(electionPositionId: string) {
  const [grouped, voted] = await Promise.all([
    db.ballot.groupBy({ by: ["candidateId"], where: { electionPositionId }, _count: { _all: true } }),
    db.voteRecord.count({ where: { electionPositionId } }),
  ]);
  const counts = new Map(grouped.map((g) => [g.candidateId, g._count._all]));
  const cast = grouped.reduce((n, g) => n + g._count._all, 0);
  return { counts, cast, abstained: voted - cast, turnout: voted };
}
