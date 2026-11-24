import "server-only";
import type { Prisma } from "@prisma/client";
import { db } from "./db";
import { clientIp } from "./auth";

/** Append-only audit trail. NEVER put a voter's candidate choice in `meta`. */
export async function audit(
  actorId: string | null,
  action: string,
  entity?: string,
  entityId?: string,
  meta?: Prisma.InputJsonValue,
) {
  await db.auditLog.create({ data: { actorId, action, entity, entityId, meta, ip: await clientIp() } });
}
