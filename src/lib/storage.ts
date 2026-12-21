import "server-only";
import { S3Client, PutObjectCommand, GetObjectCommand } from "@aws-sdk/client-s3";
import { randomBytes } from "node:crypto";

export const storageConfigured = () =>
  !!(process.env.S3_BUCKET && process.env.S3_ACCESS_KEY_ID && process.env.S3_SECRET_ACCESS_KEY && process.env.S3_PUBLIC_URL);

const IMAGE = new Set(["image/jpeg", "image/png", "image/webp"]);
const DOC = new Set(["application/pdf"]);
const VIDEO = new Set(["video/mp4", "video/webm"]);
const EXT: Record<string, string> = {
  "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "application/pdf": "pdf",
  "video/mp4": "mp4", "video/webm": "webm",
};

let client: S3Client | null = null;

/**
 * Upload a File from a form to S3-compatible storage. Returns the public URL, or null if no file was chosen.
 * Throws a user-readable Error on invalid type/size or missing configuration.
 */
export async function uploadFile(file: File | null, kind: "image" | "document" | "video"): Promise<string | null> {
  if (!file || file.size === 0) return null;
  if (!storageConfigured()) throw new Error("File storage is not configured yet (see README, section 'File storage').");
  const allowed = kind === "image" ? IMAGE : kind === "video" ? VIDEO : DOC;
  if (!allowed.has(file.type)) {
    throw new Error(kind === "image" ? "Images must be JPG, PNG or WebP." : kind === "video" ? "Videos must be MP4 or WebM." : "Documents must be PDF.");
  }
  const limitMb = kind === "image" ? 5 : kind === "video" ? 45 : 10;
  if (file.size > limitMb * 1024 * 1024) {
    throw new Error(kind === "video" ? "Video is too large (max 45 MB). Shorten the clip, or paste a YouTube or Vimeo link instead." : "File is too large.");
  }

  client ??= new S3Client({
    region: process.env.S3_REGION || "auto",
    endpoint: process.env.S3_ENDPOINT || undefined,
    forcePathStyle: !!process.env.S3_ENDPOINT,
    credentials: { accessKeyId: process.env.S3_ACCESS_KEY_ID!, secretAccessKey: process.env.S3_SECRET_ACCESS_KEY! },
  });
  const key = `${kind}s/${Date.now()}-${randomBytes(6).toString("hex")}.${EXT[file.type]}`; // never trust the client filename
  await client.send(new PutObjectCommand({
    Bucket: process.env.S3_BUCKET, Key: key, Body: Buffer.from(await file.arrayBuffer()), ContentType: file.type,
  }));
  return `${process.env.S3_PUBLIC_URL!.replace(/\/$/, "")}/${key}`;
}

export const fileFrom = (fd: FormData, name: string) => {
  const f = fd.get(name);
  return f instanceof File ? f : null;
};


/** Upload inspection evidence without exposing a public object URL. Returns only its private object key. */
export async function uploadPrivateHostelEvidence(file: File): Promise<string> {
  if (!process.env.S3_PRIVATE_BUCKET || !process.env.S3_ACCESS_KEY_ID || !process.env.S3_SECRET_ACCESS_KEY) {
    throw new Error("Private file storage is not configured. Set S3_PRIVATE_BUCKET to a non-public bucket before uploading inspection evidence.");
  }
  const allowed = new Set(["image/jpeg", "image/png", "image/webp", "application/pdf"]);
  if (!allowed.has(file.type)) throw new Error("Evidence must be a JPG, PNG, WebP or PDF file.");
  if (file.size > 5 * 1024 * 1024) throw new Error("Each evidence file must be 5 MB or smaller.");
  client ??= new S3Client({
    region: process.env.S3_REGION || "auto",
    endpoint: process.env.S3_ENDPOINT || undefined,
    forcePathStyle: !!process.env.S3_ENDPOINT,
    credentials: { accessKeyId: process.env.S3_ACCESS_KEY_ID!, secretAccessKey: process.env.S3_SECRET_ACCESS_KEY! },
  });
  const extension = file.type === "image/jpeg" ? "jpg" : file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "pdf";
  const key = `private-hostel-evidence-${Date.now()}-${randomBytes(12).toString("hex")}.${extension}`;
  await client.send(new PutObjectCommand({
    Bucket: process.env.S3_PRIVATE_BUCKET, Key: key, Body: Buffer.from(await file.arrayBuffer()),
    ContentType: file.type, Metadata: { visibility: "private", purpose: "hostel-inspection-evidence" },
  }));
  return key;
}

/** Read a private inspection evidence object after the caller has verified authorization. */
export async function readPrivateHostelEvidence(key: string) {
  if (!process.env.S3_PRIVATE_BUCKET || !process.env.S3_ACCESS_KEY_ID || !process.env.S3_SECRET_ACCESS_KEY) {
    throw new Error("Private file storage is not configured.");
  }
  client ??= new S3Client({
    region: process.env.S3_REGION || "auto",
    endpoint: process.env.S3_ENDPOINT || undefined,
    forcePathStyle: !!process.env.S3_ENDPOINT,
    credentials: { accessKeyId: process.env.S3_ACCESS_KEY_ID!, secretAccessKey: process.env.S3_SECRET_ACCESS_KEY! },
  });
  return client.send(new GetObjectCommand({ Bucket: process.env.S3_PRIVATE_BUCKET, Key: key }));
}
