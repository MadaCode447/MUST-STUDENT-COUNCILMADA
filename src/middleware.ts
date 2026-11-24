import { NextResponse, type NextRequest } from "next/server";

// Cheap gate: bounce visitors without a session cookie. Real authorisation (signature, role, permission)
// is enforced server-side in every page and action via requireUser/requirePermission.
export function middleware(req: NextRequest) {
  if (!req.cookies.get("must_session")) return NextResponse.redirect(new URL("/login", req.url));
  return NextResponse.next();
}

export const config = { matcher: ["/dashboard/:path*", "/admin/:path*"] };
