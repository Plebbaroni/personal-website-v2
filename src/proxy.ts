import { NextResponse, type NextRequest } from "next/server";

const CMS = /^\/(admin|api)(\/|$)/i;
const PUBLIC_IMAGE = /^\/api\/media\/file\/[\w-]+\.\w+$/;

/**
 * Only ADMIN_HOST can reach the CMS. Everyone else gets a read-only site.
 *
 * Blocking paths alone isn't enough: Next accepts a POST to any page as a call
 * to the admin's server actions.
 */
export function proxy(request: NextRequest) {
  const adminHost = process.env.ADMIN_HOST;
  if (adminHost && request.headers.get("host") === adminHost) return NextResponse.next();

  if (request.method !== "GET" && request.method !== "HEAD") return new NextResponse(null, { status: 405 });

  const { pathname } = request.nextUrl;
  if (CMS.test(pathname) && !PUBLIC_IMAGE.test(pathname)) {
    return NextResponse.rewrite(new URL("/not-found", request.url));
  }
  return NextResponse.next();
}
