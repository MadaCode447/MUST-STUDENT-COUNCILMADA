"use server";
import { z } from "zod";
import { randomBytes, randomInt } from "node:crypto";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { clientIp, completeSessionTakeover, createSession, destroySession, hashPassword, requireUser, verifyPassword } from "@/lib/auth";
import { rateLimit } from "@/lib/rate-limit";
import { go, sha256 } from "@/lib/utils";
import { sendMail } from "@/lib/mail";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { sameProgramme } from "@/lib/programmes";

const registerSchema = z.object({
  name: z.string().trim().min(2).max(100),
  regNumber: z.string().trim().toUpperCase().min(3).max(40),
  password: z.string().min(10, "Password must be at least 10 characters").max(200),
  programme: z.string().trim().min(2).max(120),
  yearOfStudy: z.coerce.number().int().min(1).max(8).optional(),
});

export async function registerAction(fd: FormData) {
  if (!rateLimit(`reg:${await clientIp()}`, 5, 3600_000)) go("/register", { error: "Too many attempts. Try again later." });
  const p = registerSchema.safeParse(Object.fromEntries(fd));
  if (!p.success) go("/register", { error: p.error.issues[0].message });
  const d = p.data;
  const email = `${d.regNumber.toLowerCase()}@must.ac.mw`;
  const registry = await db.studentRegistry.findUnique({ where: { regNumber: d.regNumber } });
  const normalise = (value: string) => value.trim().replace(/\s+/g, " ").toLocaleLowerCase();
  const identityMatches = !!registry && registry.active && !!registry.programme &&
    normalise(registry.fullName) === normalise(d.name) &&
    sameProgramme(registry.programme, d.programme);
  if (!identityMatches) go("/register", { error: "Your name, registration number and programme must match the active official Student Registry. Contact the Electoral Commission if your details are incorrect." });

  // Same message whether the email or registration number exists, to avoid account enumeration.
  const clash = await db.user.findFirst({ where: { OR: [{ email }, { regNumber: d.regNumber }] } });
  if (clash) go("/login", { ok: "If this account can be created, a verification email has been sent. Otherwise log in." });

  const user = await db.user.create({
    data: {
      email, name: d.name, regNumber: d.regNumber, programme: d.programme, yearOfStudy: d.yearOfStudy,
      faculty: registry!.faculty, passwordHash: await hashPassword(d.password), studentVerified: true,
    },
  });
  await audit(user.id, "USER_REGISTERED", "User", user.id, { registryMatch: true });
  go("/login", { ok: "Account created. Log in and use the Send verification link button on your dashboard to verify your official MUST email." });
}

/** Let a signed-in student request their own MUST email verification link. */
export async function requestStudentEmailVerificationAction() {
  const user = await requireUser();
  const back = "/dashboard";
  if (!user.regNumber) go(back, { error: "Your account has no registration number. Contact the Student Council." });
  const regNumber = user.regNumber.toUpperCase();
  if (!rateLimit("student-self-verify:" + user.id, 3, 60 * 60_000)) go(back, { error: "You have requested too many links. Please try again later." });
  if (!process.env.SMTP_HOST) go(back, { error: "Email delivery is temporarily unavailable. Please contact the website administrator." });
  const appUrl = process.env.APP_URL?.replace(/\/$/, "");
  if (!appUrl) go(back, { error: "Verification email is not configured yet. Please contact the website administrator." });
  const registry = await db.studentRegistry.findUnique({ where: { regNumber } });
  const normalise = (value: string) => value.trim().replace(/\s+/g, " ").toLocaleLowerCase();
  if (!registry?.active || !registry.programme || normalise(user.name) !== normalise(registry.fullName) || normalise(user.programme ?? "") !== normalise(registry.programme) || user.email !== regNumber.toLowerCase() + "@must.ac.mw") {
    go(back, { error: "Your account details do not match the active official Student Registry. Contact the Student Council for assistance." });
  }
  if (user.emailVerifiedAt) go(back, { ok: "Your MUST email is already verified." });
  const token = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + 24 * 60 * 60_000);
  const tokenRow = await db.$transaction(async (tx) => {
    await tx.emailToken.updateMany({ where: { userId: user.id, type: "VERIFY_EMAIL", usedAt: null }, data: { expiresAt: new Date() } });
    return tx.emailToken.create({ data: { userId: user.id, tokenHash: sha256(token), type: "VERIFY_EMAIL", expiresAt } });
  });
  const sent = await sendMail(user.email, "Verify your MUST Student Council email", "Hello " + user.name + ", please verify your official MUST email by opening: " + appUrl + "/verify?token=" + token + ". This single-use link expires in 24 hours.");
  if (!sent) {
    await db.emailToken.delete({ where: { id: tokenRow.id } });
    go(back, { error: "We could not send the email. Please try again later or contact the Student Council." });
  }
  await audit(user.id, "STUDENT_EMAIL_VERIFICATION_SENT", "User", user.id, { regNumber });
  go(back, { ok: "A verification link has been sent to " + user.email + ". Check your inbox and spam folder." });
}

export async function verifyEmailToken(token: string) {
  const t = await db.emailToken.findUnique({ where: { tokenHash: sha256(token) } });
  if (!t || t.usedAt || t.expiresAt <= new Date() || t.type !== "VERIFY_EMAIL") return false;
  const verified = await db.$transaction(async (tx) => {
    const claimed = await tx.emailToken.updateMany({
      where: { id: t.id, usedAt: null, expiresAt: { gt: new Date() }, type: "VERIFY_EMAIL" },
      data: { usedAt: new Date() },
    });
    if (claimed.count !== 1) return false;
    await tx.user.update({ where: { id: t.userId }, data: { emailVerifiedAt: new Date() } });
    return true;
  });
  if (!verified) return false;
  await audit(t.userId, "EMAIL_VERIFIED", "User", t.userId);
  return true;
}

export async function verifyEmailTokenAction(fd: FormData) {
  const token = String(fd.get("token") ?? "");
  if (!token || token.length > 200) redirect("/verify?error=invalid");
  const ok = await verifyEmailToken(token);
  if (!ok) redirect("/verify?error=invalid");
  redirect("/login?ok=Your%20MUST%20email%20has%20been%20verified.");
}

export async function loginAction(fd: FormData) {
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  const password = String(fd.get("password") ?? "");
  const ip = await clientIp();
  if (!rateLimit(`login:${ip}`, 10, 15 * 60_000) || !rateLimit(`login:${email}`, 5, 15 * 60_000))
    go("/login", { error: "Too many attempts. Wait 15 minutes." });

  const user = await db.user.findUnique({ where: { email } });
  const ok = await verifyPassword(password, user?.passwordHash ?? "$2a$12$invalidinvalidinvalidinvalidinvalidinvalidinvalidinvalidi");
  if (!user || !ok || !user.isActive) {
    await audit(null, "LOGIN_FAILED", "User", user?.id);
    go("/login", { error: "Incorrect email or password." });
  }

  const sessionCreated = await createSession(user.id);
  if (!sessionCreated) {
    const recentOtps = await db.emailToken.count({
      where: { userId: user.id, type: "SESSION_TAKEOVER", createdAt: { gt: new Date(Date.now() - 15 * 60_000) } },
    });
    if (recentOtps >= 3 || !rateLimit(`takeover-send:${user.id}`, 3, 15 * 60_000))
      go("/login", { error: "Too many verification codes requested. Please try again in 15 minutes." });
    if (!process.env.SMTP_HOST) go("/login", { error: "Email verification is not available right now. Please contact the Student Council." });
    const code = String(randomInt(100000, 1000000));
    const otp = await db.emailToken.create({
      data: { userId: user.id, tokenHash: sha256(`${user.id}:${code}`), type: "SESSION_TAKEOVER", expiresAt: new Date(Date.now() + 10 * 60_000) },
    });
    const sent = await sendMail(
      user.email,
      "MUST Student Council account sign-in verification",
      `A sign-in was requested while your account already had an active session.\n\nYour one-time verification code is: ${code}\n\nIt expires in 10 minutes and can only be used once. If you did not request this, do not share the code. Your existing session has not been changed.`
    );
    if (!sent) {
      await db.emailToken.update({ where: { id: otp.id }, data: { usedAt: new Date() } });
      go("/login", { error: "We could not send the verification email. Your existing session is unchanged. Please try again later." });
    }
    redirect(`/login?takeover=1&email=${encodeURIComponent(email)}&next=${encodeURIComponent(String(fd.get("next") ?? ""))}&ok=${encodeURIComponent("A verification code has been sent to your registered email.")}`);
  }

  await audit(user.id, "LOGIN", "User", user.id);
  const requested = String(fd.get("next") ?? "");
  const safeNext = requested.startsWith("/") && !requested.startsWith("//") ? requested : "";
  redirect(user.role === "STUDENT" ? (safeNext || "/dashboard") : "/admin");
}

export async function verifySessionTakeoverAction(fd: FormData) {
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  const code = String(fd.get("code") ?? "").trim();
  const requested = String(fd.get("next") ?? "");
  const safeNext = requested.startsWith("/") && !requested.startsWith("//") ? requested : "";
  const ip = await clientIp();
  if (!rateLimit(`takeover-verify:${ip}`, 10, 15 * 60_000))
    go("/login", { error: "Too many verification attempts. Try again later." });
  if (!/^\d{6}$/.test(code)) go(`/login?takeover=1&email=${encodeURIComponent(email)}`, { error: "Enter the six-digit code." });

  const user = await db.user.findUnique({ where: { email } });
  if (!user || !user.isActive) go("/login", { error: "The verification code is invalid or has expired." });
  const otp = await db.emailToken.findFirst({
    where: { userId: user.id, type: "SESSION_TAKEOVER", usedAt: null, expiresAt: { gt: new Date() }, attempts: { lt: 5 } },
    orderBy: { createdAt: "desc" },
  });
  if (!otp) go("/login", { error: "The verification code has expired. Sign in again to request a new one." });
  if (otp.tokenHash !== sha256(`${user.id}:${code}`)) {
    const attempts = otp.attempts + 1;
    await db.emailToken.update({ where: { id: otp.id }, data: { attempts, ...(attempts >= 5 ? { usedAt: new Date() } : {}) } });
    go(`/login?takeover=1&email=${encodeURIComponent(email)}`, { error: attempts >= 5 ? "Too many incorrect codes. Sign in again to request a new code." : "That code is incorrect. Please try again." });
  }
  const success = await completeSessionTakeover(user.id, otp.id);
  if (!success) go("/login", { error: "The code is no longer valid. Please sign in again." });
  await audit(user.id, "SESSION_TAKEOVER", "User", user.id);
  redirect(user.role === "STUDENT" ? (safeNext || "/dashboard") : "/admin");
}

export async function logoutAction() {
  await destroySession();
  redirect("/");
}

export async function updateProfileAction(fd: FormData) {
  const user = await requireUser();
  const p = z.object({
    name: z.string().trim().min(2).max(100),
    phone: z.string().trim().max(30).optional(),
    programme: z.string().trim().max(120).optional(),
    yearOfStudy: z.coerce.number().int().min(1).max(8).optional(),
  }).safeParse(Object.fromEntries(fd));
  if (!p.success) go("/dashboard/profile", { error: p.error.issues[0].message });
  await db.user.update({
    where: { id: user.id },
    data: { ...p.data, phone: p.data.phone || null, emailNotifications: fd.get("emailNotifications") === "on" },
  });
  go("/dashboard/profile", { ok: "Profile updated." });
}

export async function changePasswordAction(fd: FormData) {
  const user = await requireUser();
  const cur = String(fd.get("current") ?? ""), next = String(fd.get("next") ?? "");
  if (next.length < 10) go("/dashboard/profile", { error: "New password must be at least 10 characters." });
  if (!(await verifyPassword(cur, user.passwordHash))) go("/dashboard/profile", { error: "Current password is wrong." });
  await db.user.update({ where: { id: user.id }, data: { passwordHash: await hashPassword(next) } });
  await audit(user.id, "PASSWORD_CHANGED", "User", user.id);
  go("/dashboard/profile", { ok: "Password changed." });
}

export async function markNotificationsReadAction() {
  const user = await requireUser();
  await db.notification.updateMany({ where: { userId: user.id, readAt: null }, data: { readAt: new Date() } });
  redirect("/dashboard");
}


/** Request a single-use password-reset link. The response never reveals whether an account exists. */
export async function requestPasswordResetAction(fd: FormData) {
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  const ip = await clientIp();
  if (!rateLimit("password-reset-ip:" + ip, 5, 60 * 60_000) ||
      !rateLimit("password-reset-email:" + email, 3, 60 * 60_000)) {
    go("/forgot-password", { ok: "If an active account exists for that address, a password-reset link will be sent." });
  }

  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    const user = await db.user.findUnique({ where: { email } });
    if (user?.isActive && process.env.SMTP_HOST) {
      const token = randomBytes(32).toString("hex");
      const tokenHash = sha256(token);
      const now = new Date();
      await db.$transaction(async (tx) => {
        await tx.emailToken.updateMany({
          where: { userId: user.id, type: "PASSWORD_RESET", usedAt: null },
          data: { usedAt: now },
        });
        await tx.emailToken.create({
          data: { userId: user.id, tokenHash, type: "PASSWORD_RESET", expiresAt: new Date(now.getTime() + 30 * 60_000) },
        });
      });
      const host = process.env.APP_URL || (process.env.VERCEL_URL
        ? "https://" + process.env.VERCEL_URL
        : (await headers()).get("origin") || "http://localhost:3000");
      const link = host.replace(/\/$/, "") + "/reset-password?token=" + token;
      const sent = await sendMail(
        user.email,
        "Reset your MUST Student Council password",
        "A password reset was requested for your MUST Student Council account.\n\nOpen this link to choose a new password:\n" + link + "\n\nThis link expires in 30 minutes and can only be used once. Completing the reset will sign out existing sessions. If you did not request this, you can ignore this email."
      );
      if (!sent) {
        await db.emailToken.updateMany({
          where: { userId: user.id, type: "PASSWORD_RESET", tokenHash, usedAt: null },
          data: { usedAt: new Date() },
        });
      }
    }
  }
  go("/forgot-password", { ok: "If an active account exists for that address, a password-reset link will be sent." });
}

/** Consume a password-reset token exactly once and revoke all existing account sessions. */
export async function resetPasswordAction(fd: FormData) {
  const token = String(fd.get("token") ?? "").trim();
  const password = String(fd.get("password") ?? "");
  const confirm = String(fd.get("confirmPassword") ?? "");
  if (!/^[a-f0-9]{64}$/.test(token)) go("/reset-password", { error: "This reset link is invalid or has expired." });
  if (password.length < 10 || password.length > 200)
    go("/reset-password?token=" + encodeURIComponent(token), { error: "Your new password must be at least 10 characters." });
  if (password !== confirm)
    go("/reset-password?token=" + encodeURIComponent(token), { error: "The passwords do not match." });

  const tokenHash = sha256(token);
  const reset = await db.emailToken.findUnique({ where: { tokenHash } });
  if (!reset || reset.type !== "PASSWORD_RESET" || reset.usedAt || reset.expiresAt <= new Date())
    go("/forgot-password", { error: "This reset link is invalid or has expired. Request a new one." });

  const now = new Date();
  const result = await db.$transaction(async (tx) => {
    const claimed = await tx.emailToken.updateMany({
      where: { id: reset.id, userId: reset.userId, type: "PASSWORD_RESET", usedAt: null, expiresAt: { gt: now } },
      data: { usedAt: now },
    });
    if (claimed.count !== 1) return false;
    const updated = await tx.user.updateMany({
      where: { id: reset.userId, isActive: true },
      data: { passwordHash: await hashPassword(password), activeSessionId: null },
    });
    if (updated.count !== 1) return false;
    // Keep the existing security behavior: password reset signs out all devices.
    await tx.authSession.deleteMany({ where: { userId: reset.userId } });
    await tx.emailToken.updateMany({
      where: { userId: reset.userId, type: "PASSWORD_RESET", usedAt: null },
      data: { usedAt: now },
    });
    return true;
  });
  if (!result) go("/forgot-password", { error: "This reset link is invalid or has expired. Request a new one." });
  await audit(reset.userId, "PASSWORD_RESET", "User", reset.userId);
  go("/login", { ok: "Your password has been reset. Sign in with your new password." });
}
