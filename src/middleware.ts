import { NextResponse, type NextRequest } from "next/server";

// Basic auth for /admin. Disabled (404) unless ADMIN_PASSWORD is set. Edge-safe, so no node:crypto here.
export function middleware(req: NextRequest) {
  const password = process.env.ADMIN_PASSWORD;
  if (!password) return new NextResponse("Not found", { status: 404 });
  const header = req.headers.get("authorization");
  if (header?.startsWith("Basic ")) {
    const decoded = atob(header.slice(6));
    const i = decoded.indexOf(":");
    if (i >= 0 && decoded.slice(i + 1) === password) return NextResponse.next();
  }
  return new NextResponse("Authentication required", { status: 401, headers: { "www-authenticate": 'Basic realm="admin"' } });
}

export const config = { matcher: ["/admin/:path*"] };
