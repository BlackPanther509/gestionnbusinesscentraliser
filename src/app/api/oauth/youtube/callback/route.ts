import { NextResponse, type NextRequest } from "next/server";
import { requireOwner } from "@/lib/auth";
import { connectYouTube } from "@/lib/integrations/youtube";
import { syncYouTube } from "@/lib/integrations/social";

export const maxDuration = 60;

export async function GET(req: NextRequest) {
  await requireOwner();
  const q = req.nextUrl.searchParams, origin = req.nextUrl.origin;
  const back = (path: string) => {
    const r = NextResponse.redirect(new URL(path, origin));
    r.cookies.set("youtube_state", "", { path: "/api/oauth/youtube", maxAge: 0 });
    return r;
  };
  const fail = (m: string) => back(`/reglages?tab=integrations&error=${encodeURIComponent(m)}`);
  const state = req.cookies.get("youtube_state")?.value;
  if (!state || state !== q.get("state")) return fail("YouTube : connexion expirée, recommence.");
  const code = q.get("code");
  if (!code) return fail(`YouTube : ${q.get("error") || "autorisation refusée"}`);
  try {
    await connectYouTube(code, origin);
    const n = await syncYouTube();
    return back(`/reglages?tab=integrations&notice=${encodeURIComponent(`YouTube connecté : ${n} vidéo(s) récupérée(s). Elles sont dans Marketing → Reels.`)}`);
  } catch (e) { return fail((e as Error).message); }
}
