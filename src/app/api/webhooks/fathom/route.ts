import { same } from "@/lib/totp";
import { NextResponse, after } from "next/server";
import { verifyFathom, upsertFathomMeeting } from "@/lib/integrations/fathom";
import { analyzeCall, runAgent } from "@/lib/agents";
import { webhookToken, getConfig } from "@/lib/config";

export const maxDuration = 300;

export async function POST(req: Request) {
  const raw = await req.text();
  const url = new URL(req.url);
  const okSig = await verifyFathom(raw, req.headers);
  const okToken = same(url.searchParams.get("token") || req.headers.get("x-webhook-token") || "", await webhookToken());
  if (!okSig && !okToken) return NextResponse.json({ error: "non autorisé" }, { status: 401 });
  const call = await upsertFathomMeeting(JSON.parse(raw));
  if (await getConfig("ANTHROPIC_API_KEY")) after(() => runAgent("analyse-appel", () => analyzeCall(call.id)).catch(() => {}));
  return NextResponse.json({ ok: true, id: call.id });
}
