import { NextResponse, type NextRequest } from "next/server";
import { requireOwner } from "@/lib/auth";
import { tiktokAuthUrl } from "@/lib/integrations/tiktok";

export async function GET(req: NextRequest) {
  await requireOwner();
  const state = crypto.randomUUID();
  let url: string;
  try { url = await tiktokAuthUrl(req.nextUrl.origin, state); }
  catch { return NextResponse.redirect(new URL(`/reglages?tab=integrations&error=${encodeURIComponent("TikTok : colle d'abord la clé client et la clé secrète, enregistre, puis reclique sur « Connecter mon compte TikTok ».")}`, req.nextUrl.origin)); }
  const res = NextResponse.redirect(url);
  res.cookies.set("tiktok_state", state, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/api/oauth/tiktok", maxAge: 600 });
  return res;
}
