import { db } from "../db";
import { getConfig, requireConfig } from "../config";
import { startOfDay } from "../utils";
import { tiktokToken } from "./tiktok";
import type { Platform } from "@prisma/client";

const GRAPH = "https://graph.facebook.com/v21.0";

async function j(url: string, init?: RequestInit) {
  const r = await fetch(url, init);
  const body = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(body?.error?.message || `HTTP ${r.status}`);
  return body;
}

async function account(platform: Platform, handle: string, externalId?: string) {
  return db.socialAccount.upsert({
    where: { platform_handle: { platform, handle } },
    create: { platform, handle, externalId },
    update: { externalId },
  });
}

async function snapshot(accountId: string, followers: number, extra: { impressions?: number; reach?: number; engagement?: number } = {}) {
  const date = startOfDay();
  await db.socialAccount.update({ where: { id: accountId }, data: { followers, lastSyncAt: new Date(), syncError: null } });
  await db.socialSnapshot.upsert({
    where: { accountId_date: { accountId, date } },
    create: { accountId, date, followers, ...extra },
    update: { followers, ...extra },
  });
}

async function upsertPost(accountId: string, p: { externalId: string; url?: string; caption?: string; format?: string; publishedAt: Date; views?: number; likes?: number; comments?: number; shares?: number; saves?: number; reach?: number; avgWatch?: number; totalWatch?: number; duration?: number }) {
  await db.post.upsert({
    where: { accountId_externalId: { accountId, externalId: p.externalId } },
    create: { accountId, ...p },
    update: { views: p.views, likes: p.likes, comments: p.comments, shares: p.shares, saves: p.saves, caption: p.caption, reach: p.reach, avgWatch: p.avgWatch, totalWatch: p.totalWatch, duration: p.duration },
  });
}

/** Comptes Instagram suivis : le compte principal, plus ceux ajoutés dans Réglages. */
export async function instagramIds() {
  const main = await requireConfig("INSTAGRAM_BUSINESS_ID");
  const extra = (await getConfig("INSTAGRAM_STATS_IDS")) || "";
  return [...new Set([main, ...extra.split(/[\s,;]+/)].map((x) => x.trim()).filter(Boolean))];
}

/** Filtre d'affichage : un compte Instagram retiré des Réglages est masqué partout, son historique reste en base. */
export async function shownAccounts() {
  if (!(await getConfig("INSTAGRAM_BUSINESS_ID"))) return {};
  return { OR: [{ platform: { not: "INSTAGRAM" as Platform } }, { externalId: null }, { externalId: { in: await instagramIds() } }] };
}

/** Statistiques de tous les comptes suivis. Un compte refusé par Meta ne bloque pas les autres. */
export async function syncInstagram() {
  let n = 0;
  const errors: string[] = [];
  const ids = await instagramIds();
  for (const id of ids) {
    try { n += await syncInstagramAccount(id); }
    catch (e) {
      const m = (e as Error).message;
      errors.push(`compte …${id.slice(-4)} : ${m}`);
      await db.socialAccount.updateMany({ where: { platform: "INSTAGRAM", externalId: id }, data: { syncError: m } });
    }
  }
  if (errors.length) throw new Error(errors.join(" | "));
  return n;
}

async function syncInstagramAccount(ig: string) {
  const token = await requireConfig("META_ACCESS_TOKEN");
  const me = await j(`${GRAPH}/${ig}?fields=username,followers_count&access_token=${token}`);
  const acc = await account("INSTAGRAM", me.username, ig);
  let reach = 0;
  try {
    const ins = await j(`${GRAPH}/${ig}/insights?metric=reach&period=day&access_token=${token}`);
    reach = ins.data?.[0]?.values?.at(-1)?.value ?? 0;
  } catch {}
  await snapshot(acc.id, me.followers_count ?? 0, { reach });
  const media = await j(`${GRAPH}/${ig}/media?fields=id,caption,media_type,media_product_type,permalink,timestamp,like_count,comments_count&limit=50&access_token=${token}`);
  const list = (media.data || []) as { id: string; caption?: string; media_type?: string; media_product_type?: string; permalink?: string; timestamp: string; like_count?: number; comments_count?: number }[];
  for (let i = 0; i < list.length; i += 10) await Promise.all(list.slice(i, i + 10).map(async (m) => {
    const metrics: Record<string, number> = {};
    try {
      const ins = await j(`${GRAPH}/${m.id}/insights?metric=views,reach,saved,shares&access_token=${token}`);
      for (const d of ins.data || []) metrics[d.name] = d.values?.[0]?.value ?? d.total_value?.value ?? 0;
    } catch {}
    // appel à part : ces deux mesures n'existent que pour les Reels et feraient échouer les autres
    if (m.media_product_type === "REELS") try {
      const w = await j(`${GRAPH}/${m.id}/insights?metric=ig_reels_avg_watch_time,ig_reels_video_view_total_time&access_token=${token}`);
      for (const d of w.data || []) metrics[d.name] = d.values?.[0]?.value ?? d.total_value?.value ?? 0;
    } catch {}
    const sec = (ms?: number) => (ms === undefined ? undefined : ms / 1000);
    await upsertPost(acc.id, {
      reach: metrics.reach, avgWatch: sec(metrics.ig_reels_avg_watch_time), totalWatch: sec(metrics.ig_reels_video_view_total_time),
      externalId: m.id, url: m.permalink, caption: m.caption, format: (m.media_product_type || m.media_type || "").toLowerCase(),
      publishedAt: new Date(m.timestamp), likes: m.like_count ?? 0, comments: m.comments_count ?? 0,
      views: metrics.views ?? metrics.reach ?? 0, saves: metrics.saved ?? 0, shares: metrics.shares ?? 0,
    });
  }));
  return list.length;
}

export async function syncYouTube() {
  const key = await requireConfig("YOUTUBE_API_KEY");
  const ch = await requireConfig("YOUTUBE_CHANNEL_ID");
  const c = await j(`https://www.googleapis.com/youtube/v3/channels?part=statistics,snippet,contentDetails&id=${ch}&key=${key}`);
  const item = c.items?.[0];
  if (!item) throw new Error("Chaîne YouTube introuvable");
  const acc = await account("YOUTUBE", item.snippet.customUrl || item.snippet.title, ch);
  await snapshot(acc.id, Number(item.statistics.subscriberCount || 0), { impressions: Number(item.statistics.viewCount || 0) });
  const uploads = item.contentDetails.relatedPlaylists.uploads;
  const pl = await j(`https://www.googleapis.com/youtube/v3/playlistItems?part=contentDetails&maxResults=50&playlistId=${uploads}&key=${key}`);
  const ids = (pl.items || []).map((i: { contentDetails: { videoId: string } }) => i.contentDetails.videoId).join(",");
  if (!ids) return 0;
  const vids = await j(`https://www.googleapis.com/youtube/v3/videos?part=statistics,snippet,contentDetails&id=${ids}&key=${key}`);
  for (const v of vids.items || []) {
    await upsertPost(acc.id, {
      externalId: v.id, url: `https://youtu.be/${v.id}`, caption: v.snippet.title, format: /PT(\d+S|[0-5]?\dS|1M)$/.test(v.contentDetails.duration) ? "short" : "video",
      publishedAt: new Date(v.snippet.publishedAt), views: Number(v.statistics.viewCount || 0), likes: Number(v.statistics.likeCount || 0),
      comments: Number(v.statistics.commentCount || 0),
    });
  }
  return vids.items?.length ?? 0;
}

export async function syncTikTok() {
  const h = { Authorization: `Bearer ${await tiktokToken()}`, "Content-Type": "application/json" };
  const u = await j("https://open.tiktokapis.com/v2/user/info/?fields=open_id,username,display_name,follower_count,likes_count", { headers: h });
  const user = u.data.user;
  const acc = await account("TIKTOK", user.username || user.display_name, user.open_id);
  await snapshot(acc.id, user.follower_count ?? 0, { engagement: user.likes_count ?? 0 });
  let n = 0, cursor: number | undefined;
  for (let page = 0; page < 10; page++) { // 20 vidéos par page, 200 au maximum
    const v = await j("https://open.tiktokapis.com/v2/video/list/?fields=id,title,video_description,create_time,share_url,view_count,like_count,comment_count,share_count,duration", {
      method: "POST", headers: h, body: JSON.stringify({ max_count: 20, ...(cursor ? { cursor } : {}) }),
    });
    for (const x of v.data?.videos || []) {
      await upsertPost(acc.id, {
        externalId: x.id, url: x.share_url, caption: x.title || x.video_description, format: "video", publishedAt: new Date(x.create_time * 1000),
        views: x.view_count ?? 0, likes: x.like_count ?? 0, comments: x.comment_count ?? 0, shares: x.share_count ?? 0, duration: x.duration || undefined,
      });
      n++;
    }
    if (!v.data?.has_more || !v.data?.cursor) break;
    cursor = v.data.cursor;
  }
  return n;
}

/** Synchronise toutes les plateformes configurées. */
export async function syncAllSocial() {
  const out: Record<string, string> = {};
  const jobs: [string, string, () => Promise<number>][] = [
    ["Instagram", "META_ACCESS_TOKEN", syncInstagram],
    ["YouTube", "YOUTUBE_API_KEY", syncYouTube],
    ["TikTok", "TIKTOK_ACCESS_TOKEN", syncTikTok],
  ];
  for (const [name, key, fn] of jobs) {
    if (!(await getConfig(key))) { out[name] = "non configuré"; continue; }
    try { out[name] = `${await fn()} contenus synchronisés`; }
    catch (e) { out[name] = `erreur : ${(e as Error).message}`; }
  }
  return out;
}

// ─────────── Publication ───────────

function linkedInVersion() {
  const d = new Date(); d.setMonth(d.getMonth() - 2);
  return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export async function publishLinkedIn(text: string) {
  const token = await requireConfig("LINKEDIN_ACCESS_TOKEN");
  const author = await requireConfig("LINKEDIN_AUTHOR_URN");
  const r = await fetch("https://api.linkedin.com/rest/posts", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "LinkedIn-Version": linkedInVersion(), "X-Restli-Protocol-Version": "2.0.0" },
    body: JSON.stringify({
      author, commentary: text, visibility: "PUBLIC", lifecycleState: "PUBLISHED", isReshareDisabledByAuthor: false,
      distribution: { feedDistribution: "MAIN_FEED", targetEntities: [], thirdPartyDistributionChannels: [] },
    }),
  });
  if (!r.ok) throw new Error(`LinkedIn ${r.status}: ${await r.text()}`);
  const id = r.headers.get("x-restli-id");
  return id ? `https://www.linkedin.com/feed/update/${id}` : "publié";
}

export async function publishInstagram(caption: string, mediaUrl: string) {
  const token = await requireConfig("META_ACCESS_TOKEN");
  const ig = await requireConfig("INSTAGRAM_BUSINESS_ID");
  const isVideo = /\.(mp4|mov)(\?|$)/i.test(mediaUrl);
  const params = new URLSearchParams({ caption, access_token: token, ...(isVideo ? { media_type: "REELS", video_url: mediaUrl } : { image_url: mediaUrl }) });
  const c = await j(`${GRAPH}/${ig}/media`, { method: "POST", body: params });
  for (let i = 0; i < 20; i++) {
    const s = await j(`${GRAPH}/${c.id}?fields=status_code&access_token=${token}`);
    if (s.status_code === "FINISHED" || !s.status_code) break;
    if (s.status_code === "ERROR") throw new Error("Instagram : traitement du média en échec");
    await new Promise((r) => setTimeout(r, 5000));
  }
  const p = await j(`${GRAPH}/${ig}/media_publish`, { method: "POST", body: new URLSearchParams({ creation_id: c.id, access_token: token }) });
  const perm = await j(`${GRAPH}/${p.id}?fields=permalink&access_token=${token}`).catch(() => ({}));
  return perm.permalink || `instagram:${p.id}`;
}

/** Publie une idée sur ses plateformes. */
export async function publishIdea(id: string) {
  const idea = await db.contentIdea.findUniqueOrThrow({ where: { id } });
  const text = idea.body || idea.title;
  const urls: Record<string, string> = {};
  const errors: string[] = [];
  for (const p of idea.platforms) {
    try {
      if (p === "LINKEDIN") continue; // LinkedIn n'est plus utilisé
      else if (p === "INSTAGRAM") {
        if (!idea.mediaUrl) throw new Error("un média (URL publique image/vidéo) est requis");
        urls.INSTAGRAM = await publishInstagram(text, idea.mediaUrl);
      } else errors.push(`${p} : publication automatique non supportée par l'API — à publier manuellement`);
    } catch (e) {
      errors.push(`${p} : ${(e as Error).message}`);
    }
  }
  const ok = Object.keys(urls).length > 0;
  await db.contentIdea.update({
    where: { id },
    data: { status: ok ? "PUBLISHED" : "FAILED", publishedAt: ok ? new Date() : null, publishedUrls: urls, error: errors.join(" | ") || null },
  });
  return { urls, errors };
}
