import { db } from "@/lib/db";
import { getUser } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { readPrivateHostelEvidence } from "@/lib/storage";

export const runtime = "nodejs";

export async function GET(_request: Request, { params }: { params: Promise<{ key: string }> }) {
  const user = await getUser();
  if (!user || !["hostel.view", "hostel.manage", "hostel.inspect", "hostel.review"].some((permission) =>
    can(user.role, permission as never, user.permissions)
  )) return new Response("Not found", { status: 404 });

  const { key } = await params;
  if (!/^private-hostel-evidence-[a-f0-9-]+\.(jpg|png|webp|pdf)$/.test(key)) {
    return new Response("Not found", { status: 404 });
  }

  const evidence = await db.hostelInspection.findFirst({
    where: { evidenceUrls: { has: key } },
    select: { id: true },
  });
  if (!evidence) return new Response("Not found", { status: 404 });

  try {
    const object = await readPrivateHostelEvidence(key);
    if (!object.Body) return new Response("Not found", { status: 404 });
    const bytes = await object.Body.transformToByteArray();
    // Build a concrete ArrayBuffer so the Response BodyInit type is compatible
    // across the Node/TypeScript Uint8Array generic definitions.
    const body = new ArrayBuffer(bytes.byteLength);
    new Uint8Array(body).set(bytes);
    const contentType = object.ContentType || "application/octet-stream";
    return new Response(body, {
      headers: {
        "Content-Type": contentType,
        "Content-Length": String(bytes.byteLength),
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
        "Content-Disposition": contentType === "application/pdf" ? "attachment" : "inline",
      },
    });
  } catch {
    return new Response("Evidence unavailable", { status: 404 });
  }
}
