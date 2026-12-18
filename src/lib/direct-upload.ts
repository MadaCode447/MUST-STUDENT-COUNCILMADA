import "server-only";
import { createHash, createHmac, randomBytes } from "node:crypto";
import { storageConfigured } from "./storage";

// Lets the browser send a large video straight to storage, so it never passes through Vercel
// (Vercel rejects any request body over about 4.5 MB). The server only hands out a short-lived,
// single-file upload link. The secret keys never leave the server.

const VIDEO_TYPES: Record<string, string> = { "video/mp4": "mp4", "video/webm": "webm" };
export const MAX_VIDEO_MB = 45;

const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");
const hmac = (key: string | Buffer, s: string) => createHmac("sha256", key).update(s).digest();
const enc = (s: string) => encodeURIComponent(s).replace(/[!'()*]/g, (c) => "%" + c.charCodeAt(0).toString(16).toUpperCase());

/** AWS Signature Version 4 "presigned URL" (query string signing) for S3-compatible storage. */
export function presignUrl(opts: {
  method: string;
  url: string;
  region: string;
  accessKeyId: string;
  secretAccessKey: string;
  expiresSeconds: number;
  headers?: Record<string, string>;
  now?: Date;
}): string {
  const u = new URL(opts.url);
  const amzDate = (opts.now ?? new Date()).toISOString().replace(/[:-]|\.\d{3}/g, ""); // 20260101T120000Z
  const date = amzDate.slice(0, 8);
  const scope = `${date}/${opts.region}/s3/aws4_request`;

  const headers: Record<string, string> = { host: u.host };
  for (const [k, v] of Object.entries(opts.headers ?? {})) headers[k.toLowerCase()] = v;
  const names = Object.keys(headers).sort();
  const signedHeaders = names.join(";");
  const canonicalHeaders = names.map((n) => `${n}:${headers[n].trim()}\n`).join("");

  const canonicalQuery = ([
    ["X-Amz-Algorithm", "AWS4-HMAC-SHA256"],
    ["X-Amz-Credential", `${opts.accessKeyId}/${scope}`],
    ["X-Amz-Date", amzDate],
    ["X-Amz-Expires", String(opts.expiresSeconds)],
    ["X-Amz-SignedHeaders", signedHeaders],
  ] as [string, string][])
    .map(([k, v]) => [enc(k), enc(v)] as [string, string])
    .sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))
    .map(([k, v]) => `${k}=${v}`)
    .join("&");

  const canonicalRequest = [opts.method, u.pathname, canonicalQuery, canonicalHeaders, signedHeaders, "UNSIGNED-PAYLOAD"].join("\n");
  const stringToSign = ["AWS4-HMAC-SHA256", amzDate, scope, sha256(canonicalRequest)].join("\n");
  const kSigning = hmac(hmac(hmac(hmac("AWS4" + opts.secretAccessKey, date), opts.region), "s3"), "aws4_request");
  const signature = createHmac("sha256", kSigning).update(stringToSign).digest("hex");
  return `${u.origin}${u.pathname}?${canonicalQuery}&X-Amz-Signature=${signature}`;
}

/** Validates the request and returns a 10-minute upload link plus the public address the file will have. */
export function presignVideoUpload(contentType: string, size: number) {
  if (!storageConfigured()) throw new Error("File storage is not configured yet (see README, section 'File storage').");
  const endpoint = (process.env.S3_ENDPOINT ?? "").replace(/\/$/, "");
  if (!endpoint) throw new Error("Direct uploads need S3_ENDPOINT to be set.");
  const ext = VIDEO_TYPES[contentType];
  if (!ext) throw new Error("Videos must be MP4 or WebM.");
  if (!Number.isFinite(size) || size <= 0) throw new Error("That file is empty.");
  if (size > MAX_VIDEO_MB * 1024 * 1024) {
    throw new Error(`Video is too large (max ${MAX_VIDEO_MB} MB). Shorten or compress it, or paste a YouTube or Vimeo link instead.`);
  }

  const key = `videos/${Date.now()}-${randomBytes(6).toString("hex")}.${ext}`; // never trust a client filename
  const uploadUrl = presignUrl({
    method: "PUT",
    url: `${endpoint}/${process.env.S3_BUCKET}/${key}`,
    region: process.env.S3_REGION || "auto",
    accessKeyId: process.env.S3_ACCESS_KEY_ID!,
    secretAccessKey: process.env.S3_SECRET_ACCESS_KEY!,
    expiresSeconds: 600,
    headers: { "content-type": contentType },
  });
  return { uploadUrl, publicUrl: `${process.env.S3_PUBLIC_URL!.replace(/\/$/, "")}/${key}`, contentType };
}
