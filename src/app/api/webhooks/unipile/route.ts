import { NextResponse } from "next/server";
import { handleUnipileWebhook } from "@/lib/integrations/unipile";
import { webhookToken } from "@/lib/config";

export async function POST(req: Request) {
  const url = new URL(req.url);
  if (url.searchParams.get("token") !== (await webhookToken())) return NextResponse.json({ error: "non autorisé" }, { status: 401 });
  await handleUnipileWebhook(await req.json());
  return NextResponse.json({ ok: true });
}
