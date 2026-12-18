import type { Prisma } from "@prisma/client";
import { ALL_CATEGORY_CODES, WELFARE_STATUSES } from "./welfare";

export type WelfareFilters = { q?: string; area?: string; hall?: string; room?: string; category?: string; status?: string; from?: string; to?: string };

/** Turns the filter form into a database query. Confidential reports are left out for officers who are not cleared for them. */
export function buildWelfareWhere(sp: WelfareFilters, canSeeConfidential: boolean): Prisma.WelfareReportWhereInput {
  const where: Prisma.WelfareReportWhereInput = {};
  const q = (sp.q ?? "").trim().slice(0, 40);
  if (q) where.reference = { contains: q, mode: "insensitive" };
  if (sp.area === "ON_CAMPUS" || sp.area === "OFF_CAMPUS") where.area = sp.area;
  const hall = Number(sp.hall);
  if (Number.isInteger(hall) && hall >= 1 && hall <= 8) where.hall = hall;
  const room = Number(sp.room);
  if (Number.isInteger(room) && room >= 1 && room <= 65) where.room = room;
  if (sp.category && ALL_CATEGORY_CODES.includes(sp.category)) where.category = sp.category;
  if ((WELFARE_STATUSES as readonly string[]).includes(sp.status ?? "")) where.status = sp.status as (typeof WELFARE_STATUSES)[number];
  const range: { gte?: Date; lte?: Date } = {};
  if (sp.from && /^\d{4}-\d{2}-\d{2}$/.test(sp.from)) range.gte = new Date(`${sp.from}T00:00:00+02:00`);
  if (sp.to && /^\d{4}-\d{2}-\d{2}$/.test(sp.to)) range.lte = new Date(`${sp.to}T23:59:59+02:00`);
  if (range.gte || range.lte) where.createdAt = range;
  if (!canSeeConfidential) where.confidential = false;
  return where;
}
