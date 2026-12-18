import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getUser } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { audit } from "@/lib/audit";
import { buildWelfareWhere, type WelfareFilters } from "@/lib/welfare-filters";
import { STATUS_LABEL, categoryLabel } from "@/lib/welfare";

export const dynamic = "force-dynamic";

const cell = (v: unknown) => {
  const t = v === null || v === undefined ? "" : String(v);
  return /[",\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
};

/** CSV for reports to university management. It contains no student names, contact details or descriptions. */
export async function GET(req: Request) {
  const user = await getUser();
  if (!user || !can(user.role, "welfare.manage")) return NextResponse.json({ error: "Not allowed." }, { status: 403 });

  const p = new URL(req.url).searchParams;
  const filters: WelfareFilters = {};
  for (const k of ["q", "area", "hall", "room", "category", "status", "from", "to"] as const) { const v = p.get(k); if (v) filters[k] = v; }

  const rows = await db.welfareReport.findMany({
    where: buildWelfareWhere(filters, can(user.role, "welfare.confidential")),
    orderBy: { createdAt: "desc" },
    take: 5000,
  });
  const header = ["Reference", "Area", "Hall", "Room", "Off-campus area", "Category", "Status", "Urgent", "Submitted", "Resolved"];
  const lines = [header.join(",")];
  for (const r of rows) {
    lines.push([
      r.reference, r.area === "ON_CAMPUS" ? "On campus" : "Off campus", r.hall, r.room, r.location, categoryLabel(r.area, r.category),
      STATUS_LABEL[r.status], r.urgent ? "Yes" : "No", r.createdAt.toISOString().slice(0, 10), r.resolvedAt?.toISOString().slice(0, 10),
    ].map(cell).join(","));
  }
  await audit(user.id, "WELFARE_EXPORT", "WelfareReport", undefined, { rows: rows.length });
  return new NextResponse(lines.join("\r\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="welfare-report-${new Date().toISOString().slice(0, 10)}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
