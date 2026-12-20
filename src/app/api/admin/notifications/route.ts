import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getUser } from "@/lib/auth";
import { can } from "@/lib/permissions";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET() {
  const user = await getUser();
  if (!user || user.role === "STUDENT") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const counts: Record<string, number> = {};
  const jobs: Promise<void>[] = [];
  const add = (key: string, allowed: boolean, query: () => Promise<number>) => {
    if (allowed) jobs.push(query().then((count) => { counts[key] = count; }));
  };
  add("societies", can(user.role, "societies.manage"), () => db.society.count({ where: { status: "PENDING" } }));
  add("lostFound", can(user.role, "lostfound.manage"), async () => {
    const [claims, reports] = await Promise.all([
      db.lostFoundClaim.count({ where: { status: "PENDING" } }),
      db.lostFoundItem.count({ where: { moderation: "PENDING" } }),
    ]);
    return claims + reports;
  });
  add("elections", can(user.role, "elections.manage"), () => db.candidate.count({ where: { status: "PENDING" } }));
  add("fundraising", can(user.role, "donations.view"), () => db.donation.count({ where: { status: "PENDING" } }));
  add("academic", can(user.role, "academic.review"), () => db.academicCase.count({ where: { status: { in: ["SUBMITTED", "RECEIVED", "UNDER_REVIEW", "FOLLOW_UP"] }, ...(user.role === "ACADEMIC_AFFAIRS_OFFICER" ? { assignedToId: user.id } : {}) } }));
  add("welfare", can(user.role, "welfare.manage"), async () => {
    const [reports, requests] = await Promise.all([
      db.welfareReport.count({ where: { status: { in: ["SUBMITTED", "UNDER_REVIEW", "AWAITING_RESPONSE"] }, ...(can(user.role, "welfare.confidential") ? {} : { confidential: false }) } }),
      db.accommodationRequest.count({ where: { status: { in: ["PENDING", "UNDER_REVIEW"] } } }),
    ]);
    return reports + requests;
  });
  add("events", can(user.role, "events.manage"), () => db.event.count({ where: { status: "DRAFT", isDemo: false } }));
  add("complaints", can(user.role, "feedback.review"), () =>
    db.feedback.count({ where: { status: { in: ["RECEIVED", "UNDER_REVIEW"] }, ...(can(user.role, "feedback.confidential") ? {} : { confidential: false }) } }));
  await Promise.all(jobs);
  return NextResponse.json({ counts, updatedAt: new Date().toISOString() }, { headers: { "Cache-Control": "private, no-store, max-age=0" } });
}
