import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { presignVideoUpload } from "@/lib/direct-upload";

export const dynamic = "force-dynamic";

/** Gives a signed-in society administrator a short-lived link for uploading one video straight to storage. */
export async function POST(req: Request) {
  const user = await getUser();
  if (!user || !can(user.role, "societies.manage")) {
    return NextResponse.json({ error: "You do not have permission to upload." }, { status: 403 });
  }
  let body: { contentType?: unknown; size?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Bad request." }, { status: 400 });
  }
  try {
    return NextResponse.json(presignVideoUpload(String(body.contentType ?? ""), Number(body.size)));
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }
}
