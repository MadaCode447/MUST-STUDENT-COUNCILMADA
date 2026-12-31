import { NextResponse } from "next/server";
import { createHash, createHmac, randomBytes } from "node:crypto";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";

export const runtime = "nodejs";

const TYPES: Record<string, { kind: "image" | "video" | "audio" | "file"; ext: string; max: number }> = {
  "image/jpeg": { kind: "image", ext: "jpg", max: 10 },
  "image/png": { kind: "image", ext: "png", max: 10 },
  "image/webp": { kind: "image", ext: "webp", max: 10 },
  "video/mp4": { kind: "video", ext: "mp4", max: 45 },
  "video/webm": { kind: "video", ext: "webm", max: 45 },
  "audio/webm": { kind: "audio", ext: "webm", max: 15 },
  "audio/mp4": { kind: "audio", ext: "m4a", max: 15 },
  "audio/ogg": { kind: "audio", ext: "ogg", max: 15 },
  "application/pdf": { kind: "file", ext: "pdf", max: 20 },
  "text/plain": { kind: "file", ext: "txt", max: 10 },
  "text/csv": { kind: "file", ext: "csv", max: 10 },
  "application/msword": { kind: "file", ext: "doc", max: 20 },
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": { kind: "file", ext: "docx", max: 20 },
  "application/vnd.ms-excel": { kind: "file", ext: "xls", max: 20 },
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": { kind: "file", ext: "xlsx", max: 20 },
  "application/vnd.ms-powerpoint": { kind: "file", ext: "ppt", max: 20 },
  "application/vnd.openxmlformats-officedocument.presentationml.presentation": { kind: "file", ext: "pptx", max: 20 },
};
const encode = (value: string) => encodeURIComponent(value).replace(/[!'()*]/g, c => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
const hmac = (key: Buffer | string, value: string) => createHmac("sha256", key).update(value).digest();
const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const origin = request.headers.get("origin");
    if (origin && origin !== new URL(request.url).origin) return NextResponse.json({ error: "Invalid upload origin." }, { status: 403 });
    const body = await request.json();
    const conversationId = String(body?.conversationId ?? "");
    const contentType = String(body?.contentType ?? "").toLowerCase().split(";")[0].trim();
    const size = Number(body?.size);
    const fileName = String(body?.fileName ?? "attachment").replace(/[\\/\u0000-\u001f]/g, "_").slice(0, 180);
    const spec = TYPES[contentType];
    if (!conversationId || !spec) return NextResponse.json({ error: "This file type is not supported." }, { status: 400 });
    if (!Number.isSafeInteger(size) || size <= 0 || size > spec.max * 1024 * 1024) return NextResponse.json({ error: `This file must be ${spec.max} MB or smaller.` }, { status: 400 });
    const member = await db.conversationMember.findFirst({ where: { conversationId, userId: user.id }, select: { conversationId: true } });
    if (!member) return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
    const others = await db.conversationMember.findMany({ where: { conversationId, userId: { not: user.id } }, select: { userId: true } });
    const otherIds = others.map(x => x.userId);
    const blocks = await db.userBlock.findMany({ where: { OR: [{ blockerId: user.id, blockedId: { in: otherIds } }, { blockerId: { in: otherIds }, blockedId: user.id }] } });
    if (blocks.length) return NextResponse.json({ error: "Messaging is unavailable in this conversation." }, { status: 403 });

    const { S3_ENDPOINT, S3_REGION, S3_BUCKET, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY, S3_PUBLIC_URL } = process.env;
    if (!S3_ENDPOINT || !S3_BUCKET || !S3_ACCESS_KEY_ID || !S3_SECRET_ACCESS_KEY || !S3_PUBLIC_URL) return NextResponse.json({ error: "File storage is not configured." }, { status: 503 });
    const endpoint = new URL(S3_ENDPOINT);
    if (endpoint.protocol !== "https:" || !endpoint.hostname) {
      return NextResponse.json({ error: "Storage endpoint configuration is invalid. Check the S3_ENDPOINT setting in Vercel." }, { status: 503 });
    }
    if (S3_BUCKET !== "Must-uploads") {
      return NextResponse.json({ error: "The messaging storage bucket is not configured correctly. The bucket name must be exactly Must-uploads." }, { status: 503 });
    }
    const publicBase = new URL(S3_PUBLIC_URL);
    if (publicBase.protocol !== "https:") {
      return NextResponse.json({ error: "The public storage URL must use HTTPS." }, { status: 503 });
    }
    const region = S3_REGION || "auto";
    const now = new Date();
    const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
    const dateStamp = amzDate.slice(0, 8);
    const key = `message-attachments/${Date.now()}-${randomBytes(12).toString("hex")}.${spec.ext}`;
    const path = `${endpoint.pathname.replace(/\/$/, "")}/${encode(S3_BUCKET)}/${key.split("/").map(encode).join("/")}`;
    const scope = `${dateStamp}/${region}/s3/aws4_request`;
    const params: Record<string, string> = { "X-Amz-Algorithm": "AWS4-HMAC-SHA256", "X-Amz-Credential": `${S3_ACCESS_KEY_ID}/${scope}`, "X-Amz-Date": amzDate, "X-Amz-Expires": "900", "X-Amz-SignedHeaders": "host" };
    const query = Object.entries(params).sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => `${encode(k)}=${encode(v)}`).join("&");
    const canonical = ["PUT", path, query, `host:${endpoint.host}\n`, "host", "UNSIGNED-PAYLOAD"].join("\n");
    const toSign = ["AWS4-HMAC-SHA256", amzDate, scope, sha256(canonical)].join("\n");
    const kDate = hmac(`AWS4${S3_SECRET_ACCESS_KEY}`, dateStamp);
    const kRegion = hmac(kDate, region);
    const kService = hmac(kRegion, "s3");
    const signature = createHmac("sha256", hmac(kService, "aws4_request")).update(toSign).digest("hex");
    return NextResponse.json({ uploadUrl: `${endpoint.origin}${path}?${query}&X-Amz-Signature=${signature}`, publicUrl: `${S3_PUBLIC_URL.replace(/\/$/, "")}/${key}`, kind: spec.kind, fileName });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not prepare upload.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
