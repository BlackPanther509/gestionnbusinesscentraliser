import { getConfig, requireConfig, setConfig } from "../config";

/**
 * Connexion TikTok officielle (Login Kit + Display API) : statistiques du compte et des vidéos.
 * L'accès dure 24 h : il est renouvelé tout seul avec le jeton de renouvellement.
 */
const TOKEN_URL = "https://open.tiktokapis.com/v2/oauth/token/";
export const TIKTOK_SCOPES = "user.info.basic,user.info.profile,user.info.stats,video.list";
export const TIKTOK_CALLBACK = "/api/oauth/tiktok/callback";

export async function tiktokAuthUrl(origin: string, state: string) {
  const q = new URLSearchParams({ client_key: (await requireConfig("TIKTOK_CLIENT_KEY")).trim(), response_type: "code", scope: TIKTOK_SCOPES, redirect_uri: origin + TIKTOK_CALLBACK, state });
  return `https://www.tiktok.com/v2/auth/authorize/?${q}`;
}

async function token(params: Record<string, string>) {
  const r = await fetch(TOKEN_URL, {
    method: "POST", headers: { "content-type": "application/x-www-form-urlencoded", "cache-control": "no-cache" }, signal: AbortSignal.timeout(15_000),
    body: new URLSearchParams({ client_key: (await requireConfig("TIKTOK_CLIENT_KEY")).trim(), client_secret: (await requireConfig("TIKTOK_CLIENT_SECRET")).trim(), ...params }),
  });
  const b = (await r.json().catch(() => ({}))) as { access_token?: string; refresh_token?: string; expires_in?: number; scope?: string; error?: string; error_description?: string };
  if (!r.ok || !b.access_token) throw new Error(`TikTok : ${b.error_description || b.error || `erreur ${r.status}`}`);
  await setConfig("TIKTOK_ACCESS_TOKEN", b.access_token);
  if (b.refresh_token) await setConfig("TIKTOK_REFRESH_TOKEN", b.refresh_token);
  await setConfig("TIKTOK_EXPIRES_AT", String(Date.now() + (b.expires_in || 86_400) * 1000));
  return b;
}

export const connectTikTok = (code: string, origin: string) => token({ grant_type: "authorization_code", code, redirect_uri: origin + TIKTOK_CALLBACK });

/** Jeton valide, renouvelé 30 minutes avant la fin. */
export async function tiktokToken() {
  const refresh = await getConfig("TIKTOK_REFRESH_TOKEN");
  const until = Number((await getConfig("TIKTOK_EXPIRES_AT")) || 0);
  if (refresh && until - Date.now() < 30 * 60_000) return (await token({ grant_type: "refresh_token", refresh_token: refresh })).access_token as string;
  return requireConfig("TIKTOK_ACCESS_TOKEN");
}
