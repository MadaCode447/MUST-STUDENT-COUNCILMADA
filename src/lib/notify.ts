import "server-only";
import { db } from "./db";
import { sendMail } from "./mail";

type Msg = { title: string; body: string; link?: string };
const abs = (l?: string) => (l ? `${process.env.APP_URL ?? ""}${l}` : "");

/** In-app notification + email (if SMTP configured and user opted in) for specific users. */
export async function notifyUsers(userIds: string[], m: Msg) {
  if (!userIds.length) return;
  await db.notification.createMany({ data: userIds.map((userId) => ({ userId, ...m })) });
  const users = await db.user.findMany({
    where: { id: { in: userIds }, emailNotifications: true, emailVerifiedAt: { not: null } },
    select: { email: true },
  });
  for (const u of users) await sendMail(u.email, m.title, `${m.body}\n\n${abs(m.link)}`);
}

/** Broadcast to every active, verified student. Processed in chunks to keep memory flat. */
export async function notifyAll(m: Msg) {
  let cursor: string | undefined;
  for (;;) {
    const batch = await db.user.findMany({
      where: { isActive: true, emailVerifiedAt: { not: null } },
      select: { id: true }, take: 500, orderBy: { id: "asc" },
      ...(cursor ? { skip: 1, cursor: { id: cursor } } : {}),
    });
    if (!batch.length) break;
    await notifyUsers(batch.map((b) => b.id), m);
    cursor = batch[batch.length - 1].id;
  }
}
