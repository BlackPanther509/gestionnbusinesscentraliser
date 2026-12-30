import Link from "next/link";
import { db } from "@/lib/db";
import { PageHeader, Card, Stat, Grid, Badge, Empty, RangePicker } from "@/components/ui";
import { PostLink } from "@/components/post-link";
import { videoHref } from "@/lib/post-link";
import { LineC } from "@/components/charts";
import { Submit } from "@/components/forms";
import { shownAccounts } from "@/lib/integrations/social";
import { syncSocialAction, addManualPost, deletePost } from "@/app/actions/marketing";
import { num, dateFr, rangeFrom, PLATFORM_LABEL, cn } from "@/lib/utils";
import { dayKeys } from "@/lib/metrics";
import type { Platform } from "@prisma/client";

const PLATFORMS: Platform[] = ["INSTAGRAM", "YOUTUBE", "TIKTOK", "FACEBOOK"];

export default async function MarketingPage({ searchParams }: { searchParams: Promise<{ range?: string; platform?: string; sort?: string; compte?: string }> }) {
  const sp = await searchParams;
  const { from, label, days } = rangeFrom(sp.range);
  const platform = PLATFORMS.includes(sp.platform as Platform) ? (sp.platform as Platform) : undefined;
  const sort = (["views", "likes", "comments", "leads", "engagement"].includes(sp.sort || "") ? sp.sort : "views") as string;
  const shown = await shownAccounts();
  const [accounts, posts] = await Promise.all([
    db.socialAccount.findMany({ where: shown, include: { snapshots: { where: { date: { gte: from } }, orderBy: { date: "asc" } } }, orderBy: { platform: "asc" } }),
    db.post.findMany({ where: { publishedAt: { gte: from }, ...(sp.compte ? { accountId: sp.compte } : {}), account: { AND: [shown, platform && !sp.compte ? { platform } : {}] } }, include: { account: true, _count: { select: { leads: true } } } }),
  ]);
  const eng = (p: (typeof posts)[number]) => (p.views ? ((p.likes + p.comments + p.shares + p.saves) / p.views) * 100 : 0);
  const sorted = [...posts].sort((a, b) => sort === "leads" ? b._count.leads - a._count.leads : sort === "engagement" ? eng(b) - eng(a) : (b[sort as "views"] as number) - (a[sort as "views"] as number));
  const keys = dayKeys(Math.min(days, 180));
  const chart = keys.map((k) => {
    const row: Record<string, string | number> = { jour: k.slice(5).split("-").reverse().join("/") };
    for (const a of accounts) {
      const snap = [...a.snapshots].reverse().find((s) => s.date.toISOString().slice(0, 10) <= k);
      if (snap) row[a.id] = snap.followers;
    }
    return row;
  });
  const totals = { views: posts.reduce((s, p) => s + p.views, 0), likes: posts.reduce((s, p) => s + p.likes, 0), comments: posts.reduce((s, p) => s + p.comments, 0), leads: posts.reduce((s, p) => s + p._count.leads, 0) };
  const q = (o: Record<string, string | undefined>) => "?" + new URLSearchParams(Object.entries({ range: sp.range, platform: sp.platform, sort: sp.sort, compte: sp.compte, ...o }).filter(([, v]) => v) as [string, string][]).toString();

  return (
    <>
      <PageHeader title="Réseaux & contenus" subtitle={`Performances en temps réel · ${label}`}>
        <RangePicker base="/marketing" current={sp.range} extra={platform ? `&platform=${platform}` : ""} />
        <form action={async () => { "use server"; await syncSocialAction(); }}><Submit className="btn" pendingText="Synchro…">Synchroniser</Submit></form>
      </PageHeader>

      <Grid cols={4}>
        {accounts.length ? accounts.map((a) => {
          const first = a.snapshots[0]?.followers ?? a.followers;
          const delta = a.followers - first;
          return (
            <div key={a.id} className="card !p-4">
              <div className="flex items-center justify-between"><span className="text-xs font-medium text-zinc-500">{PLATFORM_LABEL[a.platform]} · @{a.handle}</span>{a.syncError && <Badge tone="red">erreur</Badge>}</div>
              <div className="mt-1 text-2xl font-semibold tabular-nums">{num(a.followers)}</div>
              <div className={cn("text-xs", delta >= 0 ? "text-emerald-600" : "text-red-600")}>{delta >= 0 ? "+" : ""}{num(delta)} abonnés sur la période</div>
              <div className="mt-1 text-[11px] text-zinc-400">Synchro : {a.lastSyncAt ? dateFr(a.lastSyncAt) : "manuelle"}</div>
            </div>
          );
        }) : <div className="col-span-2 lg:col-span-4"><Empty>Aucun compte connecté. Configure Instagram / YouTube / TikTok dans <Link className="underline" href="/reglages?tab=integrations">Réglages</Link> puis clique « Synchroniser », ou ajoute tes posts LinkedIn manuellement ci-dessous.</Empty></div>}
      </Grid>

      {accounts.length > 0 && (
        <Card title="Évolution des abonnés" className="mt-4">
          <LineC data={chart} x="jour" series={accounts.map((a) => ({ key: a.id, label: `${PLATFORM_LABEL[a.platform]} @${a.handle}` }))} />
        </Card>
      )}

      <div className="mt-4"><Grid cols={4}>
        <Stat label="Vues" value={num(totals.views)} /><Stat label="Likes" value={num(totals.likes)} />
        <Stat label="Commentaires" value={num(totals.comments)} /><Stat label="Leads générés par les posts" value={num(totals.leads)} />
      </Grid></div>

      <Card className="mt-4" title={`Contenus (${posts.length}) — classés par ${sort}`} action={
        <div className="flex flex-wrap gap-1 text-xs">
          <Link href={q({ platform: undefined, compte: undefined })} className={cn("btn-ghost btn-sm", !platform && !sp.compte && "is-on")}>Toutes</Link>
          {accounts.filter((a) => a.platform === "INSTAGRAM").length > 1 && accounts.filter((a) => a.platform === "INSTAGRAM").map((a) => <Link key={a.id} href={q({ platform: undefined, compte: a.id })} className={cn("btn-ghost btn-sm", sp.compte === a.id && "is-on")}>@{a.handle}</Link>)}
          {PLATFORMS.map((p) => <Link key={p} href={q({ platform: p, compte: undefined })} className={cn("btn-ghost btn-sm", platform === p && !sp.compte && "is-on")}>{PLATFORM_LABEL[p]}</Link>)}
        </div>}>
        {sorted.length ? (
          <div className="overflow-x-auto"><table className="table">
            <thead><tr><th>Contenu</th><th>Date</th>{["views", "likes", "comments", "engagement", "leads"].map((k) => <th key={k}><Link href={q({ sort: k })} className={sort === k ? "text-indigo-600" : ""}>{({ views: "Vues", likes: "Likes", comments: "Com.", engagement: "Engag.", leads: "Leads" } as Record<string, string>)[k]} ↓</Link></th>)}<th></th></tr></thead>
            <tbody>{sorted.slice(0, 100).map((p, i) => (
              <tr key={p.id}>
                <td className="max-w-md"><div className="flex items-start gap-2">{i < 3 && <Badge tone="green">Top {i + 1}</Badge>}<Badge>{PLATFORM_LABEL[p.account.platform]} · @{p.account.handle}</Badge><PostLink video={videoHref(p, p.account.platform)} url={p.url} className="line-clamp-2 hover:underline">{p.caption || "(sans texte)"}</PostLink></div></td>
                <td className="whitespace-nowrap text-zinc-500">{dateFr(p.publishedAt)}</td>
                <td className="tabular-nums">{num(p.views)}</td><td className="tabular-nums">{num(p.likes)}</td><td className="tabular-nums">{num(p.comments)}</td>
                <td className="tabular-nums">{eng(p).toFixed(1)} %</td><td className="tabular-nums">{p._count.leads}</td>
                <td><form action={deletePost.bind(null, p.id)}><Submit className="btn-danger" confirm="Supprimer ce contenu ?">✕</Submit></form></td>
              </tr>
            ))}</tbody>
          </table></div>
        ) : <Empty>Aucun contenu sur la période.</Empty>}
      </Card>

      <Card title="Ajouter un contenu manuellement (ex. post Facebook)" className="mt-4">
        <form action={addManualPost} className="grid grid-cols-2 gap-3 md:grid-cols-6">
          <div><label className="label">Plateforme</label><select name="platform" className="input">{PLATFORMS.map((p) => <option key={p} value={p}>{PLATFORM_LABEL[p]}</option>)}</select></div>
          <div><label className="label">Compte</label><input name="handle" className="input" placeholder="ton-profil" required /></div>
          <div><label className="label">Date</label><input name="publishedAt" type="date" className="input" /></div>
          <div><label className="label">Format</label><input name="format" className="input" placeholder="carrousel, texte…" /></div>
          <div className="col-span-2"><label className="label">URL</label><input name="url" className="input" /></div>
          <div className="col-span-2 md:col-span-6"><label className="label">Texte / accroche</label><textarea name="caption" rows={2} className="input" /></div>
          {["views", "likes", "comments", "shares", "saves", "followers"].map((k) => <div key={k}><label className="label">{({ views: "Impressions/vues", likes: "Réactions", comments: "Commentaires", shares: "Partages", saves: "Enregistrements", followers: "Abonnés (compte)" } as Record<string, string>)[k]}</label><input name={k} type="number" className="input" /></div>)}
          <div className="col-span-2 md:col-span-6"><Submit>Ajouter</Submit></div>
        </form>
      </Card>
    </>
  );
}
