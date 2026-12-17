import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { isAllowedEmail } from "@/lib/validate";

// Every page and API route requires an allow-listed user, except the sign-in page and Auth.js's own routes.
export const proxy = auth((req) => {
  if (isAllowedEmail(req.auth?.user?.email, process.env.ALLOWED_EMAILS)) return NextResponse.next();
  if (req.nextUrl.pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "Please sign in." }, { status: 401 });
  }
  const url = new URL("/signin", req.nextUrl.origin);
  const back = req.nextUrl.pathname + req.nextUrl.search;
  if (back !== "/") url.searchParams.set("callbackUrl", back);
  return NextResponse.redirect(url);
});

export const config = {
  matcher: ["/((?!api/auth|signin|_next/static|_next/image|favicon.ico|icon.svg|robots.txt).*)"],
};
