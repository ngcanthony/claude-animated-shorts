import "server-only";
import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { isAllowedEmail } from "./validate";

/** Returns the signed-in, allow-listed email, or a 401/403 response for route handlers. */
export async function requireUser(): Promise<{ email: string } | { response: NextResponse }> {
  const session = await auth();
  const email = session?.user?.email ?? null;
  if (!email) return { response: NextResponse.json({ error: "Please sign in." }, { status: 401 }) };
  if (!isAllowedEmail(email, process.env.ALLOWED_EMAILS)) {
    return { response: NextResponse.json({ error: "This account is not allowed." }, { status: 403 }) };
  }
  return { email: email.toLowerCase() };
}
