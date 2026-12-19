"use server";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { clientIp, createSession, destroySession, hashPassword, requireUser, verifyPassword } from "@/lib/auth";
import { sendMail } from "@/lib/mail";
import { rateLimit } from "@/lib/rate-limit";
import { go, sha256 } from "@/lib/utils";
import { redirect } from "next/navigation";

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
    normalise(registry.programme) === normalise(d.programme);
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
  const token = randomBytes(32).toString("hex");
  await db.emailToken.create({
    data: { userId: user.id, tokenHash: sha256(token), type: "VERIFY_EMAIL", expiresAt: new Date(Date.now() + 24 * 3600_000) },
  });
  await sendMail(email, "Verify your MUST Student Council account",
    `Hello ${d.name},\n\nConfirm your email: ${process.env.APP_URL}/verify?token=${token}\n\nThis link expires in 24 hours.`);
  await audit(user.id, "USER_REGISTERED", "User", user.id, { registryMatch: matched });
  go("/login", { ok: "Account created. Check your university email for the verification link." });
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
  // Always run bcrypt so response time doesn't reveal whether the email exists.
  const ok = await verifyPassword(password, user?.passwordHash ?? "$2a$12$invalidinvalidinvalidinvalidinvalidinvalidinvalidinvalidi");
  if (!user || !ok || !user.isActive) {
    await audit(null, "LOGIN_FAILED", "User", user?.id);
    go("/login", { error: "Incorrect email or password." });
  }
  await createSession(user.id);
  await audit(user.id, "LOGIN", "User", user.id);
  redirect(user.role === "STUDENT" ? "/dashboard" : "/admin");
}

export async function logoutAction() {
  await destroySession();
  redirect("/");
}

export async function resendVerificationAction() {
  const user = await requireUser();
  const expectedEmail = user.regNumber ? `${user.regNumber.toLowerCase()}@must.ac.mw` : "";
  if (user.email === expectedEmail && user.emailVerifiedAt) go("/dashboard", { ok: "Your MUST email is already verified." });
  if (!expectedEmail || user.email !== expectedEmail)
    go("/dashboard", { error: "Your official MUST email needs to be set by the Student Registry administrator before it can be verified." });
  if (!rateLimit(`resend:${user.id}`, 3, 3600_000)) go("/dashboard", { error: "Please wait before requesting another email." });
  const token = randomBytes(32).toString("hex");
  await db.emailToken.updateMany({ where: { userId: user.id, type: "VERIFY_EMAIL", usedAt: null }, data: { expiresAt: new Date() } });
  await db.emailToken.create({
    data: { userId: user.id, tokenHash: sha256(token), type: "VERIFY_EMAIL", expiresAt: new Date(Date.now() + 24 * 3600_000) },
  });
  await sendMail(user.email, "Verify your MUST Student Council account", `Confirm your email: ${process.env.APP_URL}/verify?token=${token}`);
  go("/dashboard", { ok: "Verification email sent." });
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
