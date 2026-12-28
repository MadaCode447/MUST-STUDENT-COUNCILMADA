import { NextResponse } from "next/server";
import { createHmac, randomBytes } from "node:crypto";
import { requirePermission } from "@/lib/auth";

export const runtime = "nodejs";

const VIDEO_TYPES: Record<string, string> = { "video/mp4": "mp4", "video/webm": "webm" };
const encode = (value: string) => encodeURIComponent(value).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
const hmac = (key: Buffer | string, value: string) => createHmac("sha256", key).update(value).digest();
const sha256 = (value: string) => createHmac("sha256", "").update(value).digest("hex");

export async function POST(request: Request) {
  try {
    await requirePermission("societies.manage");
    const origin = request.headers.get("origin");
    if (origin && origin !== new URL(request.url).origin) {
      return NextResponse.json({ error: "Invalid upload origin." }, { status: 403 });
    }
    const body = await request.json();
    const contentType = String(body?.contentType ?? "");
    const size = Number(body?.size);
    const extension = VIDEO_TYPES[contentType];
    if (!extension) return NextResponse.json({ error: "Videos must be MP4 or WebM." }, { status: 400 });
    if (!Number.isFinite(size) || size <= 0 || size > 45 * 1024 * 1024) {
      return NextResponse.json({ error: "Video must be 45 MB or smaller." }, { status: 400 });
    }

    const { S3_ENDPOINT, S3_REGION, S3_BUCKET, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY, S3_PUBLIC_URL } = process.env;
    if (!S3_ENDPOINT || !S3_BUCKET || !S3_ACCESS_KEY_ID || !S3_SECRET_ACCESS_KEY || !S3_PUBLIC_URL) {
      return NextResponse.json({ error: "File storage is not configured." }, { status: 503 });
    }
    const endpoint = new URL(S3_ENDPOINT);
    const region = S3_REGION || "auto";
    const now = new Date();
    const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
    const dateStamp = amzDate.slice(0, 8);
    const key = `videos/${Date.now()}-${randomBytes(12).toString("hex")}.${extension}`;
    const path = `${endpoint.pathname.replace(/\/$/, "")}/${encode(S3_BUCKET)}/${key.split("/").map(encode).join("/")}`;
    const credentialScope = `${dateStamp}/${region}/s3/aws4_request`;
    const params: Record<string, string> = {
      "X-Amz-Algorithm": "AWS4-HMAC-SHA256",
      "X-Amz-Credential": `${S3_ACCESS_KEY_ID}/${credentialScope}`,
      "X-Amz-Date": amzDate,
      "X-Amz-Expires": "900",
      "X-Amz-SignedHeaders": "host",
    };
    const canonicalQuery = Object.entries(params).sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => `${encode(k)}=${encode(v)}`).join("&");
    const canonicalRequest = ["PUT", path, canonicalQuery, `host:${endpoint.host}\n`, "host", "UNSIGNED-PAYLOAD"].join("\n");
    const stringToSign = ["AWS4-HMAC-SHA256", amzDate, credentialScope, createHmac("sha256", "").update(canonicalRequest).digest("hex")].join("\n");
    const kDate = hmac(`AWS4${S3_SECRET_ACCESS_KEY}`, dateStamp);
    const kRegion = hmac(kDate, region);
    const kService = hmac(kRegion, "s3");
    const kSigning = hmac(kService, "aws4_request");
    const signature = createHmac("sha256", kSigning).update(stringToSign).digest("hex");
    const uploadUrl = `${endpoint.origin}${path}?${canonicalQuery}&X-Amz-Signature=${signature}`;
    const publicUrl = `${S3_PUBLIC_URL.replace(/\/$/, "")}/${key}`;
    return NextResponse.json({ uploadUrl, publicUrl, key });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not prepare upload.";
    return NextResponse.json({ error: message }, { status: 403 });
  }
}
