import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth-guard";
import { getEvents, getReel, mediaFor } from "@/lib/reels";
import { parseAfter } from "@/lib/validate";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  if ("response" in user) return user.response;
  const { id } = await ctx.params;
  const reel = await getReel(id);
  if (!reel) return NextResponse.json({ error: "Reel not found." }, { status: 404 });
  const after = parseAfter(new URL(req.url).searchParams.get("after"));
  const [events, media] = await Promise.all([getEvents(id, after), mediaFor(reel)]);
  return NextResponse.json({ reel, events, media });
}
