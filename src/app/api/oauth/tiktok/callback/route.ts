import { NextResponse, type NextRequest } from "next/server";
import { requireOwner } from "@/lib/auth";
import { connectTikTok } from "@/lib/integrations/tiktok";
import { syncTikTok } from "@/lib/integrations/social";

export async function GET(req: NextRequest) {
  await requireOwner();
  const q = req.nextUrl.searchParams, origin = req.nextUrl.origin;
  const back = (k: "notice" | "error", m: string) => {
    const r = NextResponse.redirect(new URL(`/reglages?tab=integrations&${k}=${encodeURIComponent(m)}`, origin));
    r.cookies.set("tiktok_state", "", { path: "/api/oauth/tiktok", maxAge: 0 });
    return r;
  };
  const state = req.cookies.get("tiktok_state")?.value;
  if (!state || state !== q.get("state")) return back("error", "TikTok : connexion expirée, recommence.");
  const code = q.get("code");
  if (!code) return back("error", `TikTok : ${q.get("error_description") || q.get("error") || "autorisation refusée"}`);
  try {
    await connectTikTok(code, origin);
    const n = await syncTikTok();
    return back("notice", `TikTok connecté : ${n} vidéo(s) récupérée(s). Tes statistiques sont dans Marketing → Réseaux.`);
  } catch (e) { return back("error", (e as Error).message); }
}
