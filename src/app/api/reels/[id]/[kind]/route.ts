import { currentUser, isOwner } from "@/lib/auth";
import { canAccess } from "@/lib/permissions";
import { db } from "@/lib/db";
import { reelMedia } from "@/lib/integrations/reels";

/** /api/reels/{contenu}/cover : l'image de couverture. /api/reels/{contenu}/video : renvoie vers le fichier vidéo. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string; kind: string }> }) {
  const { id, kind } = await params;
  const u = await currentUser();
  if (!u || !canAccess(u, "marketing", await isOwner(u))) return new Response("Accès refusé", { status: 403 });
  const none = () => new Response("Indisponible", { status: 404, headers: { "cache-control": "no-store" } });
  if (kind !== "cover" && kind !== "video") return none();
  const post = await db.post.findUnique({ where: { id }, include: { account: true } });
  if (!post?.externalId) return none();
  try {
    const m = await reelMedia({ platform: post.account.platform, handle: post.account.handle, externalId: post.externalId });
    if (kind === "video") return m.video ? new Response(null, { status: 302, headers: { location: m.video, "cache-control": "no-store" } }) : none();
    if (!m.cover) { console.warn("reels : couverture absente", post.account.platform); return none(); }
    const img = await fetch(m.cover, { signal: AbortSignal.timeout(12_000), cache: "no-store" });
    const type = img.headers.get("content-type") || "";
    if (!img.ok || !type.startsWith("image/") || type.includes("svg")) { console.warn("reels : couverture refusée", post.account.platform, img.status, type); return none(); }
    return new Response(img.body, { headers: { "content-type": type, "cache-control": "private, max-age=86400" } });
  } catch (e) {
    console.warn("reels média :", (e as Error).message);
    return none();
  }
}
