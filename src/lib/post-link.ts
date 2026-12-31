type P = { id: string; url: string | null; format: string | null; externalId: string | null };

/** Une vidéo ou un carrousel s'ouvre dans le téléphone du dashboard ; les photos sur leur réseau. */
export function videoHref(p: P, platform: string) {
  const video = platform === "TIKTOK" || platform === "YOUTUBE" || p.format === "reels" || p.format === "reel" || p.format === "carousel";
  return video && p.externalId ? `/marketing/reels?video=${p.id}` : null;
}
