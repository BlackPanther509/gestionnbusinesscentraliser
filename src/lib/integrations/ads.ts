import { db } from "../db";
import { getConfig, requireConfig } from "../config";

const GRAPH = "https://graph.facebook.com/v21.0";
const LEAD_ACTIONS = ["lead", "onsite_conversion.lead_grouped", "offsite_conversion.fb_pixel_lead", "onsite_web_lead"];

async function metaToken() {
  return (await getConfig("META_ADS_TOKEN")) || (await requireConfig("META_ACCESS_TOKEN"));
}
async function adAccount() {
  const id = (await requireConfig("META_ADS_ACCOUNT_ID")).trim();
  return id.startsWith("act_") ? id : `act_${id}`;
}

type Insight = {
  campaign_id?: string; campaign_name?: string; adset_id?: string; adset_name?: string; ad_id: string; ad_name?: string;
  spend?: string; impressions?: string; clicks?: string; reach?: string; date_start: string; actions?: { action_type: string; value: string }[];
};

/** Synchronise les performances Meta Ads (par pub et par jour) + les visuels des créas. */
export async function syncMetaAds(days = 30) {
  const token = await metaToken();
  const act = await adAccount();
  const until = new Date().toISOString().slice(0, 10);
  const since = new Date(Date.now() - days * 864e5).toISOString().slice(0, 10);
  const params = new URLSearchParams({
    level: "ad", time_increment: "1", limit: "500", access_token: token,
    time_range: JSON.stringify({ since, until }),
    fields: "campaign_id,campaign_name,adset_id,adset_name,ad_id,ad_name,spend,impressions,clicks,reach,actions",
  });
  let url: string | null = `${GRAPH}/${act}/insights?${params}`;
  let n = 0;
  while (url) {
    const r: Response = await fetch(url);
    const j: { data?: unknown[]; paging?: { next?: string }; error?: { message?: string } } & Record<string, unknown> = await r.json();
    if (!r.ok) throw new Error(`Meta Ads : ${j?.error?.message || r.status}`);
    for (const x of (j.data || []) as Insight[]) {
      const leads = Math.max(0, ...(x.actions || []).filter((a) => LEAD_ACTIONS.includes(a.action_type)).map((a) => Number(a.value) || 0));
      const data = {
        accountId: act, campaignId: x.campaign_id, campaignName: x.campaign_name, adsetId: x.adset_id, adsetName: x.adset_name, adName: x.ad_name,
        spend: Number(x.spend || 0), impressions: Number(x.impressions || 0), clicks: Number(x.clicks || 0), reach: Number(x.reach || 0), platformLeads: leads,
      };
      const date = new Date(x.date_start);
      await db.adInsight.upsert({ where: { platform_adId_date: { platform: "META", adId: x.ad_id, date } }, create: { platform: "META", adId: x.ad_id, date, ...data }, update: data });
      n++;
    }
    url = j.paging?.next || null;
  }
  // visuels des créas (vignettes)
  let next: string | null = `${GRAPH}/${act}/ads?${new URLSearchParams({ fields: "id,name,creative{thumbnail_url,image_url}", limit: "200", access_token: token })}`;
  while (next) {
    const r: Response = await fetch(next);
    const j: { data?: unknown[]; paging?: { next?: string }; error?: { message?: string } } & Record<string, unknown> = await r.json();
    if (!r.ok) break;
    for (const ad of (j.data || []) as { id: string; name?: string; creative?: { thumbnail_url?: string; image_url?: string } }[]) {
      const thumb = ad.creative?.thumbnail_url || ad.creative?.image_url;
      if (thumb) await db.adInsight.updateMany({ where: { platform: "META", adId: ad.id }, data: { thumbnailUrl: thumb, adName: ad.name } });
    }
    next = j.paging?.next || null;
  }
  // complète le nom de pub des leads déjà rattachés
  const named = await db.adInsight.findMany({ where: { platform: "META" }, distinct: ["adId"], select: { adId: true, adName: true, campaignName: true } });
  for (const a of named) await db.lead.updateMany({ where: { adId: a.adId, adName: null }, data: { adName: a.adName, campaignName: a.campaignName } });
  return `${n} lignes de performance synchronisées`;
}

const ADS_MEDIUMS = ["ads", "paid", "cpc", "ppc", "paid_social", "paidsocial", "cpm"];

/** Rattache un lead à sa pub à partir des UTM (à configurer dans le Gestionnaire de publicités :
 *  utm_source=facebook&utm_medium=ads&utm_campaign={{campaign.name}}&utm_content={{ad.id}}). */
export async function adFromUtm(utm: Record<string, string | null | undefined> | null | undefined) {
  if (!utm) return null;
  const medium = (utm.utm_medium || utm.medium || "").toLowerCase();
  const content = utm.utm_content || utm.content || "";
  const campaign = utm.utm_campaign || utm.campaign || null;
  if (!ADS_MEDIUMS.includes(medium) && !/^\d{6,}$/.test(content)) return null;
  const known = content ? await db.adInsight.findFirst({ where: { adId: content }, select: { adName: true, campaignName: true } }) : null;
  return { medium: "ADS", adId: content || null, adName: known?.adName ?? null, campaignName: known?.campaignName ?? campaign };
}

/** Dépense saisie à la main (Google Ads, TikTok Ads, LinkedIn Ads, influence…). */
export async function addManualSpend(input: { platform: string; campaign: string; date: Date; spend: number; leads: number }) {
  const slug = input.campaign.toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g, "-").slice(0, 40) || "campagne";
  const adId = `manual-${input.platform.toLowerCase()}-${slug}`;
  const date = new Date(input.date.toISOString().slice(0, 10));
  const prev = await db.adInsight.findUnique({ where: { platform_adId_date: { platform: input.platform, adId, date } } });
  return db.adInsight.upsert({
    where: { platform_adId_date: { platform: input.platform, adId, date } },
    create: { platform: input.platform, adId, adName: input.campaign, campaignName: input.campaign, campaignId: adId, date, spend: input.spend, platformLeads: input.leads },
    update: { spend: (prev?.spend || 0) + input.spend, platformLeads: (prev?.platformLeads || 0) + input.leads },
  });
}
