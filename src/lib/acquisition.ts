import { videoHref } from "./post-link";
import { db } from "@/lib/db";
import { PLATFORM_LABEL } from "@/lib/utils";

/**
 * Rentabilité de l'acquisition sur une période.
 * - Dépense pub : données Ads Manager (AdInsight) ; à défaut, dépenses bancaires catégorisées « Publicité ».
 * - Entonnoir par cohorte : leads créés sur la période → RDV → appels tenus → ventes.
 * - Euros encaissés par canal : paiements reçus sur la période, rattachés au lead d'origine.
 */
export async function acquisition(from: Date) {
  const [insights, adTx, leads, payments] = await Promise.all([
    db.adInsight.findMany({ where: { date: { gte: from } } }),
    db.transaction.findMany({ where: { date: { gte: from }, category: "Publicité", amount: { lt: 0 } }, select: { amount: true } }),
    db.lead.findMany({
      where: { createdAt: { gte: from } },
      select: {
        id: true, channel: true, medium: true, adId: true, adName: true, campaignName: true, postId: true,
        appointments: { select: { status: true } },
        deals: { select: { amountContracted: true, payments: { where: { status: "succeeded" }, select: { amount: true } } } },
      },
    }),
    db.payment.findMany({
      where: { paidAt: { gte: from }, status: "succeeded" },
      select: { amount: true, deal: { select: { lead: { select: { channel: true, medium: true, adId: true } } } }, client: { select: { lead: { select: { channel: true, medium: true, adId: true } } } } },
    }),
  ]);

  const adsSpend = insights.reduce((s, i) => s + i.spend, 0);
  const bankSpend = adTx.reduce((s, t) => s - t.amount, 0);
  const spend = adsSpend || bankSpend;
  const spendSource = adsSpend ? "Ads Manager" : bankSpend ? "Banque (catégorie Publicité)" : null;

  const isAd = (l: { medium: string; adId: string | null }) => l.medium === "ADS" || !!l.adId;
  const channelKey = (l: { channel: string; medium: string; adId: string | null }) =>
    isAd(l) ? `Ads · ${PLATFORM_LABEL[l.channel] || l.channel}` : `${PLATFORM_LABEL[l.channel] || l.channel} · ${MEDIUM_LABEL[l.medium] || l.medium}`;

  type Row = { key: string; leads: number; booked: number; showed: number; won: number; contracted: number; cohortCash: number; cash: number; spend: number };
  const make = (key: string): Row => ({ key, leads: 0, booked: 0, showed: 0, won: 0, contracted: 0, cohortCash: 0, cash: 0, spend: 0 });
  const byChannel = new Map<string, Row>();
  const ads = make("Ads");
  const all = make("Total");
  for (const l of leads) {
    const rows = [byChannel.get(channelKey(l)) || make(channelKey(l)), all, ...(isAd(l) ? [ads] : [])];
    byChannel.set(rows[0].key, rows[0]);
    for (const r of rows) {
      r.leads++;
      if (l.appointments.length) r.booked++;
      if (l.appointments.some((a) => a.status === "SHOWED")) r.showed++;
      if (l.deals.length) r.won++;
      r.contracted += l.deals.reduce((s, d) => s + d.amountContracted, 0);
      r.cohortCash += l.deals.flatMap((d) => d.payments).reduce((s, p) => s + p.amount, 0);
    }
  }
  for (const p of payments) {
    const lead = p.deal?.lead || p.client?.lead;
    const key = lead ? channelKey(lead) : "Sans origine connue";
    const r = byChannel.get(key) || make(key);
    r.cash += p.amount;
    byChannel.set(key, r);
    all.cash += p.amount;
    if (lead && isAd(lead)) ads.cash += p.amount;
  }
  // la dépense pub est imputée aux lignes « Ads · … » au prorata des leads
  ads.spend = spend;
  const adRows = [...byChannel.values()].filter((r) => r.key.startsWith("Ads"));
  const adLeads = adRows.reduce((s, r) => s + r.leads, 0);
  for (const r of adRows) r.spend = adLeads ? (spend * r.leads) / adLeads : spend / adRows.length;
  if (!adRows.length && spend) byChannel.set("Ads (aucun lead rattaché)", { ...make("Ads (aucun lead rattaché)"), spend });

  const ratio = (a: number, b: number) => (b ? a / b : null);
  const unit = {
    cpl: ratio(spend, ads.leads),
    perBooked: ratio(spend, ads.booked),
    perShowed: ratio(spend, ads.showed),
    cac: ratio(spend, ads.won),
    roas: ratio(ads.cash, spend),
    roasContracted: ratio(ads.contracted, spend),
    // coût par lead tel que déclaré par la régie (formulaires Lead Ads, messages…)
    cplPlatform: ratio(adsSpend, insights.reduce((x, i) => x + i.platformLeads, 0)),
  };

  // créas : performance régie + résultats CRM (leads, ventes, cash) par pub
  type Creative = { adId: string; name: string; campaign: string | null; platform: string; thumb: string | null; spend: number; impressions: number; clicks: number; platformLeads: number; leads: number; booked: number; won: number; cash: number; contracted: number };
  const creatives = new Map<string, Creative>();
  for (const i of insights) {
    const c = creatives.get(i.adId) || { adId: i.adId, name: i.adName || i.adId, campaign: i.campaignName, platform: i.platform, thumb: i.thumbnailUrl, spend: 0, impressions: 0, clicks: 0, platformLeads: 0, leads: 0, booked: 0, won: 0, cash: 0, contracted: 0 };
    c.spend += i.spend; c.impressions += i.impressions; c.clicks += i.clicks; c.platformLeads += i.platformLeads;
    if (!c.thumb && i.thumbnailUrl) c.thumb = i.thumbnailUrl;
    creatives.set(i.adId, c);
  }
  for (const l of leads) {
    if (!l.adId) continue;
    const c = creatives.get(l.adId) || { adId: l.adId, name: l.adName || `Pub ${l.adId}`, campaign: l.campaignName, platform: "META", thumb: null, spend: 0, impressions: 0, clicks: 0, platformLeads: 0, leads: 0, booked: 0, won: 0, cash: 0, contracted: 0 };
    c.leads++;
    if (l.appointments.length) c.booked++;
    if (l.deals.length) c.won++;
    c.contracted += l.deals.reduce((s, d) => s + d.amountContracted, 0);
    c.cash += l.deals.flatMap((d) => d.payments).reduce((s, p) => s + p.amount, 0);
    creatives.set(l.adId, c);
  }
  const topCreatives = [...creatives.values()].sort((a, b) => b.cash - a.cash || b.won - a.won || (b.leads + b.platformLeads) - (a.leads + a.platformLeads) || b.spend - a.spend);

  // contenus organiques qui ramènent des prospects qui signent
  const postIds = [...new Set(leads.map((l) => l.postId).filter(Boolean))] as string[];
  const posts = postIds.length ? await db.post.findMany({ where: { id: { in: postIds } }, include: { account: { select: { platform: true, handle: true } } } }) : [];
  const topContent = posts.map((p) => {
    const ls = leads.filter((l) => l.postId === p.id);
    return {
      id: p.id, url: p.url, video: videoHref(p, p.account.platform), caption: p.caption, format: p.format, platform: p.account.platform, views: p.views, publishedAt: p.publishedAt,
      leads: ls.length, booked: ls.filter((l) => l.appointments.length).length, won: ls.filter((l) => l.deals.length).length,
      cash: ls.flatMap((l) => l.deals).flatMap((d) => d.payments).reduce((s, x) => s + x.amount, 0),
      contracted: ls.flatMap((l) => l.deals).reduce((s, d) => s + d.amountContracted, 0),
    };
  }).sort((a, b) => b.cash - a.cash || b.won - a.won || b.leads - a.leads);

  // campagnes
  const campaigns = new Map<string, { name: string; spend: number; impressions: number; clicks: number; platformLeads: number; leads: number; won: number; cash: number; ads: number }>();
  for (const c of creatives.values()) {
    const k = c.campaign || "Sans campagne";
    const r = campaigns.get(k) || { name: k, spend: 0, impressions: 0, clicks: 0, platformLeads: 0, leads: 0, won: 0, cash: 0, ads: 0 };
    r.spend += c.spend; r.impressions += c.impressions; r.clicks += c.clicks; r.platformLeads += c.platformLeads; r.leads += c.leads; r.won += c.won; r.cash += c.cash; r.ads++;
    campaigns.set(k, r);
  }

  return {
    spend, adsSpend, bankSpend, spendSource, unit, ads, all,
    impressions: insights.reduce((s, i) => s + i.impressions, 0),
    clicks: insights.reduce((s, i) => s + i.clicks, 0),
    platformLeads: insights.reduce((s, i) => s + i.platformLeads, 0),
    byChannel: [...byChannel.values()].sort((a, b) => b.cash - a.cash || b.leads - a.leads),
    topCreatives, topContent,
    campaigns: [...campaigns.values()].sort((a, b) => b.spend - a.spend),
    insights,
  };
}

export const MEDIUM_LABEL: Record<string, string> = {
  SETTING: "Setting", INBOUND: "Entrant", BIO: "Lien en bio", FORM: "Formulaire", ADS: "Pub", REFERRAL: "Recommandation",
};
