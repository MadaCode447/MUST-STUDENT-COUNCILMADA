"use server";

import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { go } from "@/lib/utils";

const value = (fd: FormData, key: string) => String(fd.get(key) ?? "").trim();

export async function deleteHostelAction(fd: FormData) {
  const user = await requirePermission("hostel.manage");
  const id = value(fd, "hostelId");
  const confirmation = value(fd, "confirmation");
  if (confirmation !== "DELETE") {
    go("/admin/hostels", { error: "Type DELETE in the confirmation field to remove this hostel." });
  }

  const hostel = await db.hostel.findUnique({ where: { id } });
  if (!hostel) go("/admin/hostels", { error: "Hostel not found. It may already have been deleted." });

  const [inspections, schedules, surveyPeriods, complaints] = await Promise.all([
    db.hostelInspection.count({ where: { hostelId: id } }),
    db.hostelInspectionSchedule.count({ where: { hostelId: id } }),
    db.hostelSurveyPeriod.count({ where: { hostelId: id } }),
    db.hostelComplaint.count({ where: { hostelId: id } }),
  ]);
  if (inspections + schedules + surveyPeriods + complaints > 0) {
    go("/admin/hostels", { error: "This hostel has inspection, survey, schedule or report history. It cannot be permanently deleted; suspend it instead to preserve the records." });
  }

  await audit(user.id, "HOSTEL_DELETED", "Hostel", id, {
    name: hostel.name,
    status: hostel.status,
    reason: "Authorised deletion from hostel administration",
  });
  await db.hostel.delete({ where: { id } });
  go("/admin/hostels", { ok: `Hostel “${hostel.name}” was deleted.` });
}
