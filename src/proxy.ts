import { NextResponse, type NextRequest } from "next/server";

// Optimistic check only: the real verification happens in getCurrentUser() on every page and action.
export function proxy(request: NextRequest) {
  if (!request.cookies.has("sn_session")) {
    return NextResponse.redirect(new URL("/login", request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!login|setup|_next/static|_next/image|favicon.ico|icon.svg|.*\\.(?:svg|png|jpg|ico|webp)$).*)"],
};
