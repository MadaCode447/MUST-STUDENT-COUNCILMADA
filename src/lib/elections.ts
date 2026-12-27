import "server-only";
import { db } from "./db";
import { studentEmailFromRegNumber } from "./student-email";

export type ElectionPhase = "DRAFT" | "UPCOMING" | "OPEN" | "CLOSED";

export const phaseOf = (e: { isPublished: boolean; opensAt: Date; closesAt: Date }, now = new Date()): ElectionPhase =>
  !e.isPublished ? "DRAFT" : now < e.opensAt ? "UPCOMING" : now <= e.closesAt ? "OPEN" : "CLOSED";

/** Count eligible voters from the immutable roster assigned to this election. */
export const eligibleVoterCount = async (electionId: string, faculty?: string | null) => {
  const election = await db.election.findUnique({ where: { id: electionId }, select: { semesterId: true } });
  if (!election?.semesterId) return 0;
  const roster = await db.studentSemesterStudent.findMany({
    where: { semesterId: election.semesterId, ...(faculty ? { faculty } : {}) },
    select: { regNumber: true, fullName: true, programme: true },
  });
  if (!roster.length) return 0;
  const users = await db.user.findMany({
    where: { regNumber: { in: roster.map((student) => student.regNumber) }, isActive: true, emailVerifiedAt: { not: null } },
    select: { regNumber: true, name: true, programme: true, email: true },
  });
  const byReg = new Map(users.map((user) => [user.regNumber, user]));
  const normalise = (value: string) => value.trim().replace(/\s+/g, " ").toLocaleLowerCase();
  return roster.filter((student) => {
    const user = byReg.get(student.regNumber);
    return !!user &&
      user.email === studentEmailFromRegNumber(student.regNumber) &&
      normalise(user.name) === normalise(student.fullName) &&
      normalise(user.programme ?? "") === normalise(student.programme);
  }).length;
};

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
