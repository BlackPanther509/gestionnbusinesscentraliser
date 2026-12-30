import { NextResponse, type NextRequest } from "next/server";
import { requireOwner } from "@/lib/auth";
import { youtubeAuthUrl } from "@/lib/integrations/youtube";

export async function GET(req: NextRequest) {
  await requireOwner();
  const state = crypto.randomUUID();
  let url: string;
  try { url = await youtubeAuthUrl(req.nextUrl.origin, state); }
  catch { return NextResponse.redirect(new URL(`/reglages?tab=integrations&error=${encodeURIComponent("YouTube : colle d'abord l'ID client et le code secret Google, enregistre, puis reclique sur « Connecter ma chaîne YouTube ».")}`, req.nextUrl.origin)); }
  const res = NextResponse.redirect(url);
  res.cookies.set("youtube_state", state, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/api/oauth/youtube", maxAge: 600 });
  return res;
}
