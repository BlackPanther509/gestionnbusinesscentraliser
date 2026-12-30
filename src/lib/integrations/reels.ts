import { getConfig, requireConfig } from "../config";
import { syncInstagram, syncTikTok } from "./social";

/**
 * Couvertures et vidéos des Reels. Les adresses données par Instagram et TikTok expirent :
 * elles sont redemandées à l'ouverture et gardées 30 minutes en mémoire, jamais en base.
 */
const GRAPH = "https://graph.facebook.com/v21.0";
const TTL = 30 * 60_000;
type Media = { cover?: string; video?: string };
const cache = new Map<string, { at: number; media: Promise<Media> }>();

async function j(url: string) {
  const r = await fetch(url, { signal: AbortSignal.timeout(12_000), cache: "no-store" });
  const b = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(b?.error?.message || `HTTP ${r.status}`);
  return b;
}

async function load(platform: string, handle: string, externalId: string): Promise<Media> {
  if (platform === "INSTAGRAM") {
    const m = await j(`${GRAPH}/${encodeURIComponent(externalId)}?fields=media_url,thumbnail_url&access_token=${await requireConfig("META_ACCESS_TOKEN")}`);
    return { cover: m.thumbnail_url, video: m.media_url }; // media_url absent si la musique est protégée
  }
  // TikTok ne donne pas le fichier vidéo : la lecture passe par son lecteur officiel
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
}
