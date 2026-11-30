import { NextResponse } from "next/server";
import { verifyCalendly, handleCalendly } from "@/lib/integrations/calendly";

export async function POST(req: Request) {
  const raw = await req.text();
  if (!(await verifyCalendly(raw, req.headers.get("calendly-webhook-signature")))) {
    return NextResponse.json({ error: "signature invalide" }, { status: 401 });
  }
  const body = JSON.parse(raw);
  await handleCalendly(body.event, body.payload);
  return NextResponse.json({ ok: true });
}
