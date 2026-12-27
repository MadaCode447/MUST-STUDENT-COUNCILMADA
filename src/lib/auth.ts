import "server-only";
import { randomUUID } from "node:crypto";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { SignJWT, jwtVerify } from "jose";
import bcrypt from "bcryptjs";
import { db } from "./db";
import { can, type Permission } from "./permissions";

const COOKIE = "must_session";

function secret() {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 32) throw new Error("AUTH_SECRET must be set (32+ chars). Generate: openssl rand -base64 48");
  return new TextEncoder().encode(s);
}

export const hashPassword = (pw: string) => bcrypt.hash(pw, 12);
export const verifyPassword = (pw: string, hash: string) => bcrypt.compare(pw, hash);

export async function createSession(userId: string): Promise<boolean> {
  const sessionId = randomUUID();
  const now = new Date();
  const token = await new SignJWT({ sid: sessionId }).setProtectedHeader({ alg: "HS256" })
    .setSubject(userId).setIssuedAt(now).sign(secret());

  // Keep the existing login flow, but track each device independently instead of
  // treating User.activeSessionId as a single-session lock.
  const created = await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${userId} FOR UPDATE`;
    const user = await tx.user.findUnique({ where: { id: userId }, select: { isActive: true } });
    if (!user?.isActive) return false;

    await tx.authSession.create({ data: { id: sessionId, userId, createdAt: now } });
    const sessions = await tx.authSession.findMany({
      where: { userId },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      select: { id: true },
    });
    const oldestSessionIds = sessions.slice(3).map((session) => session.id);
    if (oldestSessionIds.length) {
      await tx.authSession.deleteMany({ where: { id: { in: oldestSessionIds } } });
    }
    return true;
  });
  if (!created) return false;

  try {
    (await cookies()).set(COOKIE, token, {
      httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/",
    });
    return true;
  } catch (error) {
    await db.authSession.deleteMany({ where: { id: sessionId, userId } });
    throw error;
  }
}


/** Replace an occupied account session only after a single-use email OTP has been verified. */
export async function completeSessionTakeover(userId: string, tokenId: string): Promise<boolean> {
  const sessionId = randomUUID();
  const token = await new SignJWT({ sid: sessionId }).setProtectedHeader({ alg: "HS256" })
    .setSubject(userId).setIssuedAt().sign(secret());
  const now = new Date();
  const result = await db.$transaction(async (tx) => {
    const claimed = await tx.emailToken.updateMany({
      where: { id: tokenId, userId, type: "SESSION_TAKEOVER", usedAt: null, expiresAt: { gt: now }, attempts: { lt: 5 } },
      data: { usedAt: now },
    });
    if (claimed.count !== 1) return false;
    const updated = await tx.user.updateMany({
      where: { id: userId, isActive: true },
      data: { activeSessionId: sessionId },
    });
    return updated.count === 1;
  });
  if (!result) return false;
  (await cookies()).set(COOKIE, token, {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/",
  });
  return true;
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) {
    try {
      const { payload } = await jwtVerify(token, secret());
      if (payload.sub && typeof payload.sid === "string") {
        await db.authSession.deleteMany({ where: { id: payload.sid, userId: payload.sub } });
      }
    } catch {
      // Even an expired or invalid cookie must be cleared locally.
    }
  }
  jar.delete(COOKIE);
}

/** Current user, re-read from the DB on every request so role changes and deactivation apply immediately. */
export const getUser = cache(async () => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret());
    if (!payload.sub || typeof payload.sid !== "string") return null;
    const [user, session] = await Promise.all([
      db.user.findUnique({ where: { id: payload.sub } }),
      db.authSession.findUnique({ where: { id: payload.sid } }),
    ]);
    if (!user || !user.isActive || !session || session.userId !== user.id) return null;
    return user;
  } catch {
    return null;
  }
});

export async function requireUser() {
  const user = await getUser();
  if (!user) redirect("/login");
  return user;
}

export async function requirePermission(perm: Permission) {
  const user = await requireUser();
  if (!can(user.role, perm, user.permissions)) redirect("/dashboard?error=" + encodeURIComponent("You do not have permission for that."));
  return user;
}

export async function requireStaff() {
  const user = await requireUser();
  if (user.role === "STUDENT") redirect("/dashboard");
  return user;
}

export async function clientIp() {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown";
}

export const canVote = (u: { email: string; regNumber: string | null; emailVerifiedAt: Date | null; studentVerified: boolean; isActive: boolean }) =>
  !!u.regNumber && u.email === `${u.regNumber.toLowerCase()}@must.ac.mw` &&
  !!u.emailVerifiedAt && u.studentVerified && u.isActive;
