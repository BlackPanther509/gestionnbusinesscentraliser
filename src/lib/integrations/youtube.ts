import { getConfig, requireConfig, setConfig } from "../config";

/** Connexion YouTube officielle : la seule qui donne la courbe de rétention de tes vidéos (YouTube Analytics). Lecture seule. */
export const YOUTUBE_CALLBACK = "/api/oauth/youtube/callback";
const SCOPES = "https://www.googleapis.com/auth/youtube.readonly https://www.googleapis.com/auth/yt-analytics.readonly";
let access: { token: string; until: number } | null = null;

export async function youtubeAuthUrl(origin: string, state: string) {
  await requireConfig("GOOGLE_CLIENT_SECRET");
  const q = new URLSearchParams({ client_id: await requireConfig("GOOGLE_CLIENT_ID"), response_type: "code", scope: SCOPES, redirect_uri: origin + YOUTUBE_CALLBACK, state, access_type: "offline", prompt: "consent" });
  return `https://accounts.google.com/o/oauth2/v2/auth?${q}`;
}

async function token(params: Record<string, string>) {
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST", signal: AbortSignal.timeout(15_000), cache: "no-store",
    body: new URLSearchParams({ client_id: await requireConfig("GOOGLE_CLIENT_ID"), client_secret: await requireConfig("GOOGLE_CLIENT_SECRET"), ...params }),
  });
  const b = (await r.json().catch(() => ({}))) as { access_token?: string; refresh_token?: string; expires_in?: number; error?: string; error_description?: string };
  if (!r.ok || !b.access_token) throw new Error(b.error === "invalid_grant" ? "YouTube : connexion expirée, reconnecte ta chaîne dans Réglages." : `YouTube : ${b.error_description || b.error || `erreur ${r.status}`}`);
  if (b.refresh_token) await setConfig("YOUTUBE_REFRESH_TOKEN", b.refresh_token);
  access = { token: b.access_token, until: Date.now() + ((b.expires_in || 3600) - 300) * 1000 };
  return b.access_token;
}

export const connectYouTube = (code: string, origin: string) => token({ grant_type: "authorization_code", code, redirect_uri: origin + YOUTUBE_CALLBACK });
export async function youtubeToken() {
  if (access && Date.now() < access.until) return access.token;
  return token({ grant_type: "refresh_token", refresh_token: await requireConfig("YOUTUBE_REFRESH_TOKEN") });
}
export const youtubeConnected = async () => !!(await getConfig("YOUTUBE_REFRESH_TOKEN"));

async function report(params: Record<string, string>): Promise<(string | number)[][]> {
  const q = new URLSearchParams({ ids: "channel==MINE", endDate: new Date().toISOString().slice(0, 10), ...params });
  const r = await fetch(`https://youtubeanalytics.googleapis.com/v2/reports?${q}`, { headers: { Authorization: `Bearer ${await youtubeToken()}` }, signal: AbortSignal.timeout(20_000), cache: "no-store" });
  const b = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(b?.error?.message || `HTTP ${r.status}`);
  return b.rows || [];
}

export type VideoTotals = { totalWatch: number; avgWatch: number; avgPct: number; subscribers: number; shares: number };
export async function videoTotals() {
  const rows = await report({ startDate: "2005-02-14", dimensions: "video", metrics: "views,estimatedMinutesWatched,averageViewDuration,averageViewPercentage,subscribersGained,shares", sort: "-views", maxResults: "200" });
  return new Map<string, VideoTotals>(rows.map((r) => [String(r[0]), { totalWatch: Number(r[2]) * 60, avgWatch: Number(r[3]), avgPct: Number(r[4]), subscribers: Number(r[5]), shares: Number(r[6]) }]));
}

/** Part du public encore là à chaque instant : 1 = 100 %. Peut dépasser 100 % quand un passage est revu. */
export async function retentionCurve(videoId: string, since: Date) {
  const rows = await report({ startDate: since.toISOString().slice(0, 10), dimensions: "elapsedVideoTimeRatio", metrics: "audienceWatchRatio", filters: `video==${videoId}` });
  return rows.map((r) => ({ at: Number(r[0]), pct: Number(r[1]) * 100 })).sort((a, b) => a.at - b.at);
}

export async function dailyViews(videoId: string, since: Date) {
  const rows = await report({ startDate: since.toISOString().slice(0, 10), dimensions: "day", metrics: "views", filters: `video==${videoId}`, sort: "day" });
  let total = 0;
  return rows.map((r) => ({ day: String(r[0]), views: (total += Number(r[1])) }));
}
