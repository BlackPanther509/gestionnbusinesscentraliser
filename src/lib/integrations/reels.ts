import { getConfig, requireConfig } from "../config";
import { syncInstagram, syncTikTok, syncYouTube } from "./social";
import { tiktokToken } from "./tiktok";
import { db } from "../db";
import type { Analysis } from "../variants-ai";
import { dailyViews, retentionCurve, youtubeConnected } from "./youtube";

/**
 * Couvertures et vidéos des Reels. Les adresses données par Instagram et TikTok expirent :
 * elles sont redemandées à l'ouverture et gardées 30 minutes en mémoire, jamais en base.
 */
const GRAPH = "https://graph.facebook.com/v21.0";
const TTL = 30 * 60_000;
type Slide = { url: string; video: boolean };
type Media = { cover?: string; video?: string; slides?: Slide[] };
const cache = new Map<string, { at: number; media: Promise<Media> }>();

async function j(url: string) {
  const r = await fetch(url, { signal: AbortSignal.timeout(12_000), cache: "no-store" });
  const b = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(b?.error?.message || `HTTP ${r.status}`);
  return b;
}

let covers: { at: number; list: Promise<Map<string, string>> } | null = null;
/** Couvertures TikTok : un seul appel pour toutes les vidéos, partagé entre les images demandées en même temps. */
function tiktokCovers() {
  if (covers && Date.now() - covers.at < TTL) return covers.list;
  const list = (async () => {
    const out = new Map<string, string>();
    const headers = { Authorization: `Bearer ${await tiktokToken()}`, "Content-Type": "application/json" };
    let cursor: number | undefined;
    for (let page = 0; page < 10; page++) {
      const r = await fetch("https://open.tiktokapis.com/v2/video/list/?fields=id,cover_image_url", { method: "POST", headers, cache: "no-store", signal: AbortSignal.timeout(12_000), body: JSON.stringify({ max_count: 20, ...(cursor ? { cursor } : {}) }) });
      const b = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(`TikTok : ${b?.error?.message || r.status}`);
      for (const v of b.data?.videos || []) if (v.cover_image_url) out.set(String(v.id), v.cover_image_url);
      if (!b.data?.has_more || !b.data?.cursor) break;
      cursor = b.data.cursor;
    }
    return out;
  })();
  list.catch(() => { covers = null; });
  covers = { at: Date.now(), list };
  return list;
}

async function load(platform: string, handle: string, externalId: string): Promise<Media> {
  if (platform === "INSTAGRAM") {
    const m = await j(`${GRAPH}/${encodeURIComponent(externalId)}?fields=media_type,media_url,thumbnail_url,children{media_type,media_url,thumbnail_url}&access_token=${await requireConfig("META_ACCESS_TOKEN")}`);
    if (m.media_type === "CAROUSEL_ALBUM") {
      const kids = (m.children?.data || []) as { media_type?: string; media_url?: string; thumbnail_url?: string }[];
      return { cover: kids[0]?.thumbnail_url || kids[0]?.media_url || m.media_url, slides: kids.filter((k) => k.media_url).map((k) => ({ url: k.media_url as string, video: k.media_type === "VIDEO" })) };
    }
    return { cover: m.thumbnail_url, video: m.media_url }; // media_url absent si la musique est protégée
  }
  if (platform === "YOUTUBE") {
    // image verticale des Shorts si elle existe, sinon la miniature classique
    for (const f of ["oardefault", "maxresdefault"]) {
      const cover = `https://i.ytimg.com/vi/${externalId}/${f}.jpg`;
      if (await fetch(cover, { method: "HEAD", signal: AbortSignal.timeout(6000) }).then((r) => r.ok, () => false)) return { cover };
    }
    return { cover: `https://i.ytimg.com/vi/${externalId}/hqdefault.jpg` };
  }
  // TikTok ne donne pas le fichier vidéo : la lecture passe par son lecteur officiel
  const cover = (await tiktokCovers().catch((e) => { console.warn("reels couvertures :", (e as Error).message); return null; }))?.get(externalId);
  if (cover) return { cover };
  const m = await j(`https://www.tiktok.com/oembed?url=${encodeURIComponent(`https://www.tiktok.com/@${handle}/video/${externalId}`)}`);
  return { cover: m.thumbnail_url };
}

export function reelMedia(p: { platform: string; handle: string; externalId: string }) {
  const key = `${p.platform}:${p.externalId}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL) return hit.media;
  const media = load(p.platform, p.handle, p.externalId);
  media.catch(() => cache.delete(key));
  if (cache.size > 500) cache.clear();
  cache.set(key, { at: Date.now(), media });
  return media;
}

let lastTry = 0;
/** Ouvrir la page suffit à garder les chiffres frais : relecture si la dernière a plus de 30 minutes. */
export async function refreshReels(lastSync: Date | null) {
  if ((lastSync && Date.now() - lastSync.getTime() < TTL) || Date.now() - lastTry < 10 * 60_000) return;
  lastTry = Date.now();
  if (await getConfig("META_ACCESS_TOKEN")) await syncInstagram().catch((e) => console.warn("reels instagram :", (e as Error).message));
  if (await getConfig("TIKTOK_ACCESS_TOKEN")) await syncTikTok().catch((e) => console.warn("reels tiktok :", (e as Error).message));
  if ((await getConfig("YOUTUBE_REFRESH_TOKEN")) || (await getConfig("YOUTUBE_API_KEY"))) await syncYouTube().catch((e) => console.warn("reels youtube :", (e as Error).message));
}

export type Detail = { days: { day: string; views: number }[]; retention: { at: number; pct: number }[] | null; note: string | null };
export type FullDetail = Detail & { transcript: string | null; analysis: Analysis | null; canListen: boolean };
/** Courbes d'une vidéo, lues à l'ouverture. Aucune valeur n'est estimée : sans donnée, `note` dit pourquoi. */
export async function reelDetail(post: { id: string; externalId: string; publishedAt: Date; platform: string }): Promise<Detail> {
  const rows = await db.postSnapshot.findMany({ where: { postId: post.id }, orderBy: { date: "asc" } });
  const days = rows.map((r) => ({ day: r.date.toISOString().slice(0, 10), views: r.views }));
  if (post.platform !== "YOUTUBE") return { days, retention: null, note: null };
  if (!(await youtubeConnected())) return { days, retention: null, note: "Connecte ta chaîne dans Réglages → Intégrations pour voir la courbe de rétention." };
  try {
    const [retention, daily] = await Promise.all([retentionCurve(post.externalId, post.publishedAt), dailyViews(post.externalId, post.publishedAt)]);
    return { days: daily.length > 1 ? daily : days, retention: retention.length ? retention : null, note: retention.length ? null : "YouTube n'a pas encore assez de vues pour tracer la rétention de cette vidéo." };
  } catch (e) { return { days, retention: null, note: `YouTube : ${(e as Error).message}` }; }
}
