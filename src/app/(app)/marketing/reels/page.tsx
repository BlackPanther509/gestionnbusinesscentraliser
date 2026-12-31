import Link from "next/link";
import { after } from "next/server";
import { db } from "@/lib/db";
import { PageHeader, Stat, Grid, Empty, Notice } from "@/components/ui";
import { Submit } from "@/components/forms";
import { LocalTime } from "@/components/local-time";
import { Reels, type Reel } from "@/components/reels";
import { shownAccounts } from "@/lib/integrations/social";
import { refreshReels } from "@/lib/integrations/reels";
import { getConfig } from "@/lib/config";
import { syncSocialAction } from "@/app/actions/marketing";
import { median, verdictOf } from "@/lib/variants";
import { num, dateFr, rangeFrom, cn, PLATFORM_LABEL } from "@/lib/utils";

export const maxDuration = 300; // écoute et analyse d'une vidéo

const SORTS = { recent: "Plus récents", views: "Vues", likes: "Likes", comments: "Commentaires", shares: "Partages", engagement: "Engagement" } as const;
type Sort = keyof typeof SORTS;
const RANGES = [["all", "Tout"], ["7", "7 j"], ["30", "30 j"], ["90", "90 j"]];
const FILTERS: Record<string, { label: string; ok: (r: Reel) => boolean }> = {
  instagram: { label: "Reels Instagram", ok: (r) => r.platform === "INSTAGRAM" && !r.carousel },
  carrousels: { label: "Carrousels", ok: (r) => r.carousel },
  tiktok: { label: "TikTok", ok: (r) => r.platform === "TIKTOK" },
  shorts: { label: "YouTube Shorts", ok: (r) => r.platform === "YOUTUBE" && !r.long },
  youtube: { label: "YouTube", ok: (r) => r.long },
};

export default async function ReelsPage({ searchParams }: { searchParams: Promise<{ reseau?: string; tri?: string; range?: string; video?: string }> }) {
  const sp = await searchParams;
  const filter = sp.reseau && Object.hasOwn(FILTERS, sp.reseau) ? sp.reseau : "";
  const tri: Sort = sp.tri && Object.hasOwn(SORTS, sp.tri) ? (sp.tri as Sort) : "recent";
  const range = RANGES.some(([v]) => v === sp.range) ? (sp.range as string) : "all";
  const accounts = await db.socialAccount.findMany({ where: { AND: [await shownAccounts(), { platform: { in: ["INSTAGRAM", "TIKTOK", "YOUTUBE"] } }] } });
  const posts = await db.post.findMany({
    where: { accountId: { in: accounts.map((a) => a.id) }, externalId: { not: null }, OR: [{ account: { platform: { in: ["TIKTOK", "YOUTUBE"] } } }, { format: { in: ["reels", "reel", "carousel"] } }] },
    include: { account: true, _count: { select: { leads: true } } }, orderBy: { publishedAt: "desc" }, take: 400,
  });
  const ytConnected = !!((await getConfig("YOUTUBE_REFRESH_TOKEN")) || (await getConfig("YOUTUBE_API_KEY")));
  const lastSync = accounts.reduce<Date | null>((m, a) => (!a.lastSyncAt ? m : !m || a.lastSyncAt < m ? a.lastSyncAt : m), null);
  after(() => refreshReels(lastSync));

  // Shorts et vidéos longues, Reels et carrousels d'un même compte se comparent séparément
  const isLong = (p: (typeof posts)[number]) => p.account.platform === "YOUTUBE" && p.format !== "short";
  const groupOf = (p: (typeof posts)[number]) => `${p.accountId}${isLong(p) ? ":long" : p.format === "carousel" ? ":carrousel" : ""}`;
  const eng = (p: (typeof posts)[number]) => (p.views ? ((p.likes + p.comments + p.shares + p.saves) / p.views) * 100 : 0);
  const per = (n: number, p: { views: number }) => (p.views ? (n / p.views) * 1000 : 0);
  const medians = new Map([...new Set(posts.map(groupOf))].map((g) => {
    const v = posts.filter((p) => groupOf(p) === g);
    return [g, { views: median(v.map((p) => p.views)), engagement: median(v.map(eng)), likes: median(v.map((p) => per(p.likes, p))), comments: median(v.map((p) => per(p.comments, p))), shares: median(v.map((p) => per(p.shares, p))) }];
  }));
  const all: Reel[] = posts.map((p) => {
    const m = medians.get(groupOf(p))!;
    const vsMedian = m.views ? p.views / m.views : null, engagement = eng(p);
    const vs = (a: number, b: number) => (b ? a / b : null);
    return {
      id: p.id, platform: p.account.platform as Reel["platform"], long: isLong(p), carousel: p.format === "carousel", group: groupOf(p), handle: p.account.handle, externalId: p.externalId as string,
      url: p.url, caption: p.caption || "", date: dateFr(p.publishedAt), at: p.publishedAt.getTime(), views: p.views, likes: p.likes, comments: p.comments,
      shares: p.account.platform === "YOUTUBE" && p.avgWatch === null ? null : p.shares, saves: p.account.platform === "INSTAGRAM" ? p.saves : null,
      reach: p.reach, avgWatch: p.avgWatch, totalWatch: p.totalWatch, duration: p.duration, avgPct: p.avgPct, skipRate: p.skipRate, reposts: p.reposts, subscribers: p.subscribers,
      leads: p._count.leads, engagement, vsMedian, verdict: verdictOf(vsMedian, engagement, m.engagement),
      versus: { Likes: vs(per(p.likes, p), m.likes), Commentaires: vs(per(p.comments, p), m.comments), Partages: vs(per(p.shares, p), m.shares) },
    };
  });
  const from = range === "all" ? 0 : rangeFrom(range).from.getTime();
  const reels = all.filter((r) => r.at >= from && (!filter || FILTERS[filter].ok(r)));
  if (tri !== "recent") reels.sort((a, b) => (b[tri] ?? 0) - (a[tri] ?? 0));
  const sum = (k: "views" | "likes" | "comments" | "shares") => reels.reduce((s, r) => s + (r[k] ?? 0), 0);
  const q = (o: Record<string, string>) => "?" + new URLSearchParams(Object.entries({ reseau: filter, tri, range, ...o }).filter(([, v]) => v)).toString();
  const seg = (key: string, cur: string, opts: string[][]) => (
    <div className="seg flex-wrap" role="group">
      {opts.map(([v, l]) => <Link key={v} href={q({ [key]: v })} scroll={false} className={cn("seg__btn", cur === v && "is-on")} aria-current={cur === v ? "true" : undefined}>{l}</Link>)}
    </div>
  );

  return (
    <>
      <PageHeader title="Reels, carrousels et vidéos" subtitle={<>Instagram, TikTok et YouTube{lastSync && <> · chiffres du <LocalTime date={lastSync} /></>}</>}>
        {seg("range", range, RANGES)}
        <form action={async () => { "use server"; await syncSocialAction(); }}><Submit className="btn" pendingText="Actualisation…">Actualiser</Submit></form>
      </PageHeader>
      {accounts.filter((a) => a.syncError).map((a) => <Notice key={a.id} tone="red">{PLATFORM_LABEL[a.platform]} @{a.handle} : {a.syncError}</Notice>)}
      <Grid cols={4}>
        <Stat highlight label="Vues" value={num(sum("views"))} hint={`${reels.length} contenu${reels.length > 1 ? "s" : ""}`} />
        <Stat label="Likes" value={num(sum("likes"))} />
        <Stat label="Commentaires" value={num(sum("comments"))} />
        <Stat label="Partages" value={num(sum("shares"))} />
      </Grid>
      <Reels start={sp.video} reels={reels} all={all} filters={
        <div className="mb-4 mt-5 flex flex-wrap items-center justify-between gap-3">
          {seg("reseau", filter, [["", "Tous"], ...Object.entries(FILTERS).map(([k, f]) => [k, f.label])])}
          {seg("tri", tri, Object.entries(SORTS))}
        </div>
      } />
      {!reels.length && <Empty>{!ytConnected && (filter === "shorts" || filter === "youtube") ? <>YouTube n&apos;est pas encore connecté. Va dans <Link className="underline" href="/reglages?tab=integrations">Réglages → Intégrations</Link>, puis « Connecter ma chaîne YouTube ».</> : accounts.length ? filter === "carrousels" ? "Aucun carrousel pour l'instant. Si tu viens d'en publier un, clique sur « Actualiser »." : "Aucun contenu avec ces filtres." : <>Connecte tes réseaux dans <Link className="underline" href="/reglages?tab=integrations">Réglages</Link>, puis clique sur « Actualiser ».</>}</Empty>}
    </>
  );
}
