import { NextResponse } from "next/server";
import { handleInstagramWebhook, validSignature } from "@/lib/integrations/instagram";
import { same } from "@/lib/totp";
import { webhookToken } from "@/lib/config";

/** Vérification demandée par Meta au moment d'enregistrer l'URL. */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  if (q.get("hub.mode") === "subscribe" && same(q.get("hub.verify_token") || "", await webhookToken())) return new Response(q.get("hub.challenge") || "", { status: 200, headers: { "content-type": "text/plain" } });
  return NextResponse.json({ error: "non autorisé" }, { status: 403 });
}

export async function POST(req: Request) {
  const raw = await req.text();
  if (!(await validSignature(raw, req.headers.get("x-hub-signature-256")))) { console.warn("instagram webhook : signature refusée"); return NextResponse.json({ error: "signature invalide" }, { status: 401 }); }
  await handleInstagramWebhook(JSON.parse(raw));
  return NextResponse.json({ ok: true });
}
