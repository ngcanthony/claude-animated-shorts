import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth-guard";
import { createReel, listReels } from "@/lib/reels";
import { validatePrompt } from "@/lib/validate";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const user = await requireUser();
  if ("response" in user) return user.response;
  return NextResponse.json({ reels: await listReels() });
}

export async function POST(req: Request) {
  const user = await requireUser();
  if ("response" in user) return user.response;
  const check = validatePrompt(await req.json().catch(() => null));
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: 400 });
  const { id, startError } = await createReel(check.prompt, user.email);
  // The reel exists either way; a start failure is recorded on its run and shown on the reel page.
  return NextResponse.json(startError ? { id, error: startError } : { id });
}
