import { currentUser, isOwner } from "@/lib/auth";
import { canAccess } from "@/lib/permissions";
import { db } from "@/lib/db";
import { getConfig } from "@/lib/config";
import { transcribe } from "@/lib/integrations/listen";
import { reelDetail, reelMedia } from "@/lib/integrations/reels";

/** /api/reels/{contenu}/detail : ses courbes. /api/reels/{contenu}/cover : l'image de couverture. /api/reels/{contenu}/video : renvoie vers le fichier vidéo. /slides et /slide?n=0 : les pages d'un carrousel. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string; kind: string }> }) {
  const { id, kind } = await params;
  const u = await currentUser();
  if (!u || !canAccess(u, "marketing", await isOwner(u))) return new Response("Accès refusé", { status: 403 });
  const none = () => new Response("Indisponible", { status: 404, headers: { "cache-control": "no-store" } });
  if (!["cover", "video", "detail", "slides", "slide"].includes(kind)) return none();
  const post = await db.post.findUnique({ where: { id }, include: { account: true } });
  if (!post?.externalId) return none();
  if (kind === "detail") return Response.json({ ...(await reelDetail({ id: post.id, externalId: post.externalId, publishedAt: post.publishedAt, platform: post.account.platform })), transcript: post.transcript, analysis: post.analysis, canListen: !!(await getConfig("GROQ_API_KEY")) }, { headers: { "cache-control": "no-store" } });
  try {
    const m = await reelMedia({ platform: post.account.platform, handle: post.account.handle, externalId: post.externalId });
    if (kind === "video") return m.video ? new Response(null, { status: 302, headers: { location: m.video, "cache-control": "no-store" } }) : none();
    if (kind === "slides") return m.slides?.length ? Response.json(m.slides.map((s) => ({ video: s.video })), { headers: { "cache-control": "no-store" } }) : none();
    const slide = kind === "slide" ? m.slides?.[Number(new URL(req.url).searchParams.get("n"))] : null;
    if (kind === "slide" && !slide) return none();
    if (slide?.video) return new Response(null, { status: 302, headers: { location: slide.url, "cache-control": "no-store" } });
    const src = slide?.url || m.cover;
    if (!src) { console.warn("reels : couverture absente", post.account.platform); return none(); }
    const img = await fetch(src, { signal: AbortSignal.timeout(12_000), cache: "no-store" });
    const type = img.headers.get("content-type") || "";
    if (!img.ok || !type.startsWith("image/") || type.includes("svg")) { console.warn("reels : couverture refusée", post.account.platform, img.status, type); return none(); }
    return new Response(img.body, { headers: { "content-type": type, "cache-control": "private, max-age=86400" } });
  } catch (e) {
    console.warn("reels média :", (e as Error).message);
    return none();
  }
}

export const maxDuration = 60;

/** /api/reels/{contenu}/audio : le son de la vidéo d'origine, extrait dans le navigateur, pour l'écouter. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string; kind: string }> }) {
  const { id, kind } = await params;
  const u = await currentUser();
  if (!u || !canAccess(u, "marketing", await isOwner(u))) return Response.json({ error: "Accès refusé" }, { status: 403 });
  if (kind !== "audio" || req.headers.get("content-type") !== "audio/wav") return Response.json({ error: "Format non pris en charge" }, { status: 400 });
  const post = await db.post.findUnique({ where: { id }, select: { id: true } });
  const audio = await req.blob();
  if (!post || !audio.size || audio.size > 4_500_000) return Response.json({ error: "Fichier introuvable ou trop lourd" }, { status: 400 });
  try {
    const transcript = await transcribe(audio, "audio.wav");
    await db.post.update({ where: { id }, data: { transcript } });
    return Response.json({ transcript });
  } catch (e) { return Response.json({ error: (e as Error).message }, { status: 502 }); }
}
