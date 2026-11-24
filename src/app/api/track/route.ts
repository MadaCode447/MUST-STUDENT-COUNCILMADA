import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function POST(req: Request) {
  try {
    const { path } = await req.json();
    if (typeof path === "string" && path.startsWith("/") && path.length < 200 && !path.startsWith("/admin"))
      await db.pageView.create({ data: { path: path.split("?")[0] } });
  } catch { /* analytics must never break the site */ }
  return new NextResponse(null, { status: 204 });
}
