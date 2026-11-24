"use server";
import { z } from "zod";
import { db } from "@/lib/db";
import { clientIp, getUser } from "@/lib/auth";
import { rateLimit } from "@/lib/rate-limit";
import { go, randomCode } from "@/lib/utils";

const schema = z.object({
  type: z.enum(["COMPLAINT", "SUGGESTION", "WELFARE"]),
  subject: z.string().trim().min(3).max(150),
  body: z.string().trim().min(10).max(5000),
});

export async function submitFeedbackAction(fd: FormData) {
  if (!rateLimit(`fb:${await clientIp()}`, 5, 3600_000)) go("/feedback", { error: "Too many submissions. Try again later." });
  const p = schema.safeParse(Object.fromEntries(fd));
  if (!p.success) go("/feedback", { error: p.error.issues[0].message });

  const user = await getUser();
  const anonymous = fd.get("anonymous") === "on" || !user;
  const referenceNo = `MUST-${randomCode(10)}`;
  await db.feedback.create({
    data: {
      ...p.data, referenceNo, isAnonymous: anonymous,
      submitterId: anonymous ? null : user!.id, // anonymous means NO link to the account is stored
      confidential: fd.get("confidential") === "on" || p.data.type === "WELFARE",
    },
  });
  go(`/feedback/track?ref=${referenceNo}`, { ok: `Submitted. Keep your reference number: ${referenceNo}` });
}
