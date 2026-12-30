import Link from "next/link";
import { after } from "next/server";
import { db } from "@/lib/db";
import { PageHeader, Stat, Grid, Empty, Notice } from "@/components/ui";
import { Submit } from "@/components/forms";
import { LocalTime } from "@/components/local-time";
import { Reels, type Reel } from "@/components/reels";
import { shownAccounts } from "@/lib/integrations/social";
import { refreshReels } from "@/lib/integrations/reels";
import { syncSocialAction } from "@/app/actions/marketing";
import { num, dateFr, rangeFrom, cn, PLATFORM_LABEL } from "@/lib/utils";

export const maxDuration = 60;

const SORTS = { recent: "Plus récents", views: "Vues", likes: "Likes", comments: "Commentaires", shares: "Partages", engagement: "Engagement" } as const;
type Sort = keyof typeof SORTS;
const RANGES = [["all", "Tout"], ["7", "7 j"], ["30", "30 j"], ["90", "90 j"]];

const median = (v: number[]) => {
  if (v.length < 3) return 0; // trop peu de vidéos : la comparaison ne veut rien dire
  const s = [...v].sort((a, b) => a - b), m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

export default async function ReelsPage({ searchParams }: { searchParams: Promise<{ reseau?: string; tri?: string; range?: string }> }) {
  const sp = await searchParams;
  const reseau = sp.reseau === "instagram" ? "INSTAGRAM" : sp.reseau === "tiktok" ? "TIKTOK" : null;
  const tri: Sort = sp.tri && sp.tri in SORTS ? (sp.tri as Sort) : "recent";
  const range = RANGES.some(([v]) => v === sp.range) ? (sp.range as string) : "all";
  const accounts = await db.socialAccount.findMany({ where: { AND: [await shownAccounts(), { platform: { in: ["INSTAGRAM", "TIKTOK"] } }] } });
  const posts = await db.post.findMany({
    where: { accountId: { in: accounts.map((a) => a.id) }, externalId: { not: null }, OR: [{ account: { platform: "TIKTOK" } }, { format: { in: ["reels", "reel"] } }] },
    include: { account: true, _count: { select: { leads: true } } }, orderBy: { publishedAt: "desc" }, take: 300,
  });
  const lastSync = accounts.reduce<Date | null>((m, a) => (!a.lastSyncAt ? m : !m || a.lastSyncAt < m ? a.lastSyncAt : m), null);
  after(() => refreshReels(lastSync));

  // la médiane se calcule sur toutes les vidéos du compte, pas seulement celles affichées
  const med = new Map(accounts.map((a) => [a.id, median(posts.filter((p) => p.accountId === a.id).map((p) => p.views))]));
  const all: Reel[] = posts.map((p) => ({
    id: p.id, platform: p.account.platform as "INSTAGRAM" | "TIKTOK", handle: p.account.handle, externalId: p.externalId as string,
    url: p.url, caption: p.caption || "", date: dateFr(p.publishedAt), views: p.views, likes: p.likes, comments: p.comments, shares: p.shares,
    saves: p.account.platform === "TIKTOK" ? null : p.saves, reach: p.reach, avgWatch: p.avgWatch, totalWatch: p.totalWatch, duration: p.duration, leads: p._count.leads,
    engagement: p.views ? ((p.likes + p.comments + p.shares + p.saves) / p.views) * 100 : 0, vsMedian: med.get(p.accountId) ? p.views / (med.get(p.accountId) as number) : null,
  }));
  const from = range === "all" ? null : rangeFrom(range).from;
  const inRange = new Set(posts.filter((p) => !from || p.publishedAt >= from).map((p) => p.id));
  const reels = all.filter((r) => inRange.has(r.id) && (!reseau || r.platform === reseau));
  if (tri !== "recent") reels.sort((a, b) => b[tri] - a[tri]);
  const sum = (k: "views" | "likes" | "comments" | "shares") => reels.reduce((s, r) => s + r[k], 0);
  const views = sum("views");
  const q = (o: Record<string, string>) => "?" + new URLSearchParams(Object.entries({ reseau: sp.reseau || "", tri, range, ...o }).filter(([, v]) => v)).toString();
  const seg = (key: string, cur: string, opts: string[][]) => (
    <div className="seg flex-wrap" role="group">
      {opts.map(([v, l]) => <Link key={v} href={q({ [key]: v })} scroll={false} className={cn("seg__btn", cur === v && "is-on")} aria-current={cur === v ? "true" : undefined}>{l}</Link>)}
    </div>
  );

  return (
    <>
      <PageHeader title="Reels" subtitle={<>Instagram et TikTok{lastSync && <> · chiffres du <LocalTime date={lastSync} /></>}</>}>
        {seg("range", range, RANGES)}
        <form action={async () => { "use server"; await syncSocialAction(); }}><Submit className="btn" pendingText="Actualisation…">Actualiser</Submit></form>
      </PageHeader>
      {accounts.filter((a) => a.syncError).map((a) => <Notice key={a.id} tone="red">{PLATFORM_LABEL[a.platform]} @{a.handle} : {a.syncError}</Notice>)}
      <Grid cols={4}>
        <Stat highlight label="Vues" value={num(views)} hint={`${reels.length} vidéo${reels.length > 1 ? "s" : ""}`} />
        <Stat label="Likes" value={num(sum("likes"))} />
        <Stat label="Commentaires" value={num(sum("comments"))} />
        <Stat label="Partages" value={num(sum("shares"))} />
      </Grid>
      <div className="mb-4 mt-5 flex flex-wrap items-center justify-between gap-3">
        {seg("reseau", sp.reseau && reseau ? sp.reseau : "", [["", "Tous"], ["instagram", "Instagram"], ["tiktok", "TikTok"]])}
        {seg("tri", tri, Object.entries(SORTS))}
      </div>
      {reels.length ? <Reels reels={reels} /> : <Empty>{accounts.length ? "Aucune vidéo avec ces filtres." : <>Connecte Instagram et TikTok dans <Link className="underline" href="/reglages?tab=integrations">Réglages</Link>, puis clique sur « Actualiser ».</>}</Empty>}
    </>
  );
}
