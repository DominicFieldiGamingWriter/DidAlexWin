import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { isExcludedMatchSlug } from "./lib/official-matches";

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (!pathname.startsWith("/matches/")) return NextResponse.next();
  const slug = decodeURIComponent(pathname.slice("/matches/".length));
  if (!slug || slug.includes("/")) return NextResponse.next();
  if (!isExcludedMatchSlug(slug)) return NextResponse.next();
  return NextResponse.redirect(new URL("/matches", request.url), 301);
}

export const config = {
  matcher: ["/matches/:slug*"],
};
