import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth-guard";
import { reviseReel } from "@/lib/reels";
import { validatePrompt } from "@/lib/validate";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  if ("response" in user) return user.response;
  const { id } = await ctx.params;
  const check = validatePrompt(await req.json().catch(() => null));
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: 400 });
  const result = await reviseReel(id, check.prompt, user.email);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.code });
  return NextResponse.json(
    result.startError ? { runId: result.runId, error: result.startError } : { runId: result.runId },
  );
}
