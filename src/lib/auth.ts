import "server-only";
import { randomUUID } from "node:crypto";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { SignJWT, jwtVerify } from "jose";
import bcrypt from "bcryptjs";
import { db } from "./db";
import { can, type Permission } from "./permissions";
import { studentEmailFromRegNumber } from "./student-email";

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
  const claimed = await db.user.updateMany({
    where: {
      id: userId,
      isActive: true,
      activeSessionId: null,
    },
    data: { activeSessionId: sessionId },
  });
  // Atomic conditional update: simultaneous login attempts cannot both acquire the account.
  if (claimed.count !== 1) return false;

  try {
    const token = await new SignJWT({ sid: sessionId }).setProtectedHeader({ alg: "HS256" })
      .setSubject(userId).setIssuedAt().sign(secret());
    (await cookies()).set(COOKIE, token, {
      httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/",
    });
    return true;
  } catch (error) {
    await db.user.updateMany({
      where: { id: userId, activeSessionId: sessionId },
      data: { activeSessionId: null },
    });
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
        await db.user.updateMany({
          where: { id: payload.sub, activeSessionId: payload.sid },
          data: { activeSessionId: null },
        });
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
    const user = await db.user.findUnique({ where: { id: payload.sub } });
    if (!user || !user.isActive || user.activeSessionId !== payload.sid) return null;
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
  !!u.regNumber && u.email === studentEmailFromRegNumber(u.regNumber) &&
  !!u.emailVerifiedAt && u.studentVerified && u.isActive;
