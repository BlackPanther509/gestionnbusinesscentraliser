"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireSection } from "@/lib/auth";
import { syncAllSocial, publishIdea } from "@/lib/integrations/social";
import { runAgent, runCompetitorWatch, generateContentIdeas } from "@/lib/agents";
import { slugify } from "@/lib/utils";
import { analyseReel, variantsOf, type Analysis, type Variant } from "@/lib/variants-ai";
import { aiError } from "@/lib/ai";
import { ORDERED, hookOf } from "@/lib/content-plan";
import { syncMetaAds, addManualSpend } from "@/lib/integrations/ads";
import { s, so, n, d, msg } from "./_h";
import type { Platform, IdeaStatus } from "@prisma/client";

export async function syncSocialAction() {
  await requireSection("marketing");
  const r = await runAgent("synchro-reseaux", syncAllSocial);
  revalidatePath("/marketing");
  revalidatePath("/marketing/reels");
  return r;
}

export async function addManualPost(fd: FormData) {
  await requireSection("marketing");
  const platform = s(fd, "platform") as Platform;
  const handle = s(fd, "handle") || "moi";
  const acc = await db.socialAccount.upsert({ where: { platform_handle: { platform, handle } }, create: { platform, handle }, update: {} });
  await db.post.create({
    data: {
      accountId: acc.id, url: so(fd, "url"), caption: s(fd, "caption"), format: so(fd, "format"), publishedAt: d(fd, "publishedAt") || new Date(),
      views: n(fd, "views"), likes: n(fd, "likes"), comments: n(fd, "comments"), shares: n(fd, "shares"), saves: n(fd, "saves"),
    },
  });
  if (n(fd, "followers")) {
    const date = new Date(); date.setHours(0, 0, 0, 0);
    await db.socialAccount.update({ where: { id: acc.id }, data: { followers: n(fd, "followers") } });
    await db.socialSnapshot.upsert({ where: { accountId_date: { accountId: acc.id, date } }, create: { accountId: acc.id, date, followers: n(fd, "followers") }, update: { followers: n(fd, "followers") } });
  }
  revalidatePath("/marketing");
}

export async function updatePostStats(fd: FormData) {
  await requireSection("marketing");
  await db.post.update({ where: { id: s(fd, "id") }, data: { views: n(fd, "views"), likes: n(fd, "likes"), comments: n(fd, "comments"), shares: n(fd, "shares"), saves: n(fd, "saves") } });
  revalidatePath("/marketing");
}

export async function deletePost(id: string) {
  await requireSection("marketing");
  await db.post.delete({ where: { id } });
  revalidatePath("/marketing");
}

// Idées
export async function saveIdea(fd: FormData) {
  await requireSection("marketing");
  const id = s(fd, "id");
  const data = {
    title: s(fd, "title"), body: s(fd, "body"), platforms: fd.getAll("platforms").map(String) as Platform[],
    mediaUrl: so(fd, "mediaUrl"), scheduledAt: d(fd, "scheduledAt"), status: (s(fd, "status") || "IDEA") as IdeaStatus,
  };
  if (data.scheduledAt && data.status !== "PUBLISHED") data.status = "SCHEDULED";
  if (id) await db.contentIdea.update({ where: { id }, data });
  else await db.contentIdea.create({ data: { ...data, source: "manuel" } });
  revalidatePath("/marketing/idees");
}

export async function deleteIdea(id: string) {
  await requireSection("marketing");
  await db.contentIdea.delete({ where: { id } });
  revalidatePath("/marketing/idees");
}

export async function publishIdeaNow(id: string) {
  await requireSection("marketing");
  await publishIdea(id);
  revalidatePath("/marketing/idees");
}

export async function generateIdeasAction() {
  await requireSection("marketing");
  try { await runAgent("idees-contenu", () => generateContentIdeas(7)); } catch (e) { redirect(`/marketing/idees?error=${encodeURIComponent(msg(e))}`); }
  revalidatePath("/marketing/idees");
}

/** Ajoute une variante d'une vidéo qui marche dans les idées à tourner. */
export async function addVariant(postId: string, title: string, body: string) {
  await requireSection("marketing");
  const post = await db.post.findUnique({ where: { id: postId }, select: { id: true } });
  if (!post || !title.trim()) return { error: "Vidéo introuvable." };
  await db.contentIdea.create({ data: { title: title.trim().slice(0, 300), body: body.slice(0, 8000), platforms: [], status: "IDEA", source: "variante" } });
  revalidatePath("/marketing/idees");
  return { ok: true };
}

/** Claude écrit 5 variantes d'une vidéo, une seule chose changée à la fois. */
export async function writeVariants(postId: string): Promise<{ variants?: Variant[]; error?: string }> {
  await requireSection("marketing");
  try { return { variants: await variantsOf(postId) }; } catch (e) { return { error: aiError(e) }; }
}

/** Écoute la vidéo si c'est possible, puis explique pourquoi elle marche ou non. */
export async function analyseVideo(postId: string): Promise<{ analysis?: Analysis; transcript?: string | null; error?: string }> {
  await requireSection("marketing");
  try { return await analyseReel(postId); }
  catch (e) {
    // l'écoute a pu réussir avant l'échec de l'analyse : le texte est gardé et affiché
    const p = await db.post.findUnique({ where: { id: postId }, select: { transcript: true } });
    return { error: aiError(e), transcript: p?.transcript };
  }
}

/** Ce que Teddy dit dans la vidéo, collé à la main. */
export async function saveTranscript(postId: string, text: string) {
  await requireSection("marketing");
  await db.post.update({ where: { id: postId }, data: { transcript: text.trim().slice(0, 20000) || null } });
  return { ok: true };
}

/** Met le plan de tournage dans le tableau, numéroté dans l'ordre de sortie. L'ancien plan non tourné est remplacé ; les idées manuelles, les variantes et tout ce qui est programmé ou publié restent. */
export async function loadShootingPlan() {
  await requireSection("marketing");
  const rows: { id: string; title: string; source: string | null }[] = await db.contentIdea.findMany({ select: { id: true, title: true, source: true } });
  const have = new Map(rows.map((i) => [hookOf(i.title), i]));
  const now = new Set(ORDERED.map((p) => p.hook));
  await db.contentIdea.deleteMany({ where: { id: { in: rows.filter((i) => i.source === "plan" && !now.has(hookOf(i.title))).map((i) => i.id) }, source: "plan", status: { in: ["IDEA", "DRAFT"] } } });
  for (const p of ORDERED) {
    const old = have.get(p.hook);
    if (!old) await db.contentIdea.create({ data: { title: p.title, body: p.body, platforms: [], status: "IDEA", source: "plan" } });
    else if (old.title !== p.title) await db.contentIdea.update({ where: { id: old.id }, data: old.source === "plan" ? { title: p.title, body: p.body } : { title: p.title } });
  }
  revalidatePath("/marketing/idees");
}

/** Supprime les idées génériques (créées par l'IA ou la veille) qui ne sont ni programmées ni publiées. */
export async function deleteGenericIdeas() {
  await requireSection("marketing");
  await db.contentIdea.deleteMany({ where: { source: { in: ["ia", "veille", "assistant"] }, status: { in: ["IDEA", "DRAFT"] } } });
  revalidatePath("/marketing/idees");
}

export async function ideaFromInsight(id: string) {
  await requireSection("marketing");
  const i = await db.competitorInsight.findUniqueOrThrow({ where: { id }, include: { competitor: true } });
  await db.contentIdea.create({ data: { title: i.angle || i.title, body: `Inspiré de ${i.competitor?.name || "la veille"} : ${i.title}\n${i.summary}\n${i.url || ""}`, platforms: [], source: "veille" } });
  redirect("/marketing/idees");
}

// Veille
export async function saveCompetitor(fd: FormData) {
  await requireSection("marketing");
  const data = { name: s(fd, "name"), website: so(fd, "website"), instagram: so(fd, "instagram"), linkedin: so(fd, "linkedin"), youtube: so(fd, "youtube"), tiktok: so(fd, "tiktok"), notes: so(fd, "notes") };
  const id = s(fd, "id");
  if (id) await db.competitor.update({ where: { id }, data }); else await db.competitor.create({ data });
  revalidatePath("/marketing/veille");
}
export async function deleteCompetitor(id: string) {
  await requireSection("marketing");
  await db.competitor.delete({ where: { id } });
  revalidatePath("/marketing/veille");
}
export async function runWatchNow() {
  await requireSection("marketing");
  try { await runAgent("veille-concurrentielle", runCompetitorWatch); } catch (e) { redirect(`/marketing/veille?error=${encodeURIComponent(msg(e))}`); }
  revalidatePath("/marketing/veille");
}
export async function deleteInsight(id: string) {
  await requireSection("marketing");
  await db.competitorInsight.delete({ where: { id } });
  revalidatePath("/marketing/veille");
}

// Formulaires
function parseFields(txt: string) {
  return txt.split("\n").map((l) => l.trim()).filter(Boolean).map((l, i) => {
    const [label, type = "text", req = "", opts = ""] = l.split("|").map((x) => x.trim());
    return { id: `f${i}_${slugify(label).slice(0, 20)}`, label, type: type || "text", required: req === "*" || req.toLowerCase() === "oui", options: opts ? opts.split(",").map((o) => o.trim()) : [] };
  });
}
export async function saveForm(fd: FormData) {
  await requireSection("marketing");
  const id = s(fd, "id");
  const data = {
    title: s(fd, "title"), description: s(fd, "description"), resourceUrl: so(fd, "resourceUrl"), thankYou: s(fd, "thankYou") || "Merci ! Voici ta ressource.",
    fields: parseFields(s(fd, "fields")), active: fd.get("active") !== null,
  };
  if (id) await db.form.update({ where: { id }, data });
  else {
    let slug = slugify(s(fd, "slug") || data.title) || "formulaire";
    if (await db.form.findUnique({ where: { slug } })) slug += "-" + Math.random().toString(36).slice(2, 6);
    const f = await db.form.create({ data: { ...data, slug, active: true } });
    redirect(`/marketing/formulaires/${f.id}`);
  }
  revalidatePath("/marketing/formulaires");
}
export async function deleteForm(id: string) {
  await requireSection("marketing");
  await db.form.delete({ where: { id } });
  redirect("/marketing/formulaires");
}

// Liens
export async function saveLink(fd: FormData) {
  await requireSection("marketing");
  let slug = slugify(s(fd, "slug") || s(fd, "name"));
  if (await db.trackingLink.findUnique({ where: { slug } })) slug += "-" + Math.random().toString(36).slice(2, 5);
  let destination = s(fd, "destination");
  if (!/^https?:\/\//.test(destination)) destination = "https://" + destination;
  await db.trackingLink.create({
    data: { slug, name: s(fd, "name"), destination, source: s(fd, "source") as Platform, medium: s(fd, "medium") || "BIO", campaign: so(fd, "campaign"), ownerId: so(fd, "ownerId") },
  });
  revalidatePath("/marketing/liens");
}
export async function deleteLink(id: string) {
  await requireSection("marketing");
  await db.trackingLink.delete({ where: { id } });
  revalidatePath("/marketing/liens");
}

export async function chooseAdAccounts(fd: FormData) {
  const { requireOwner } = await import("@/lib/auth");
  const { setConfig } = await import("@/lib/config");
  await requireOwner();
  const ids = fd.getAll("account").map(String).filter((x) => /^act_\d+$/.test(x));
  if (!ids.length) redirect("/marketing/ads?comptes=1&error=Coche+au+moins+un+compte");
  await setConfig("META_ADS_ACCOUNT_ID", ids.join(","));
  try { await runAgent("synchro-ads", () => syncMetaAds(90)); } catch (e) { redirect(`/marketing/ads?error=${encodeURIComponent(msg(e))}`); }
  revalidatePath("/marketing/ads");
  redirect("/marketing/ads?range=90&notice=Comptes+enregistrés+et+synchronisés+sur+90+jours");
}

export async function syncAdsAction() {
  await requireSection("marketing");
  try { await runAgent("synchro-ads", () => syncMetaAds(90)); } catch (e) { redirect(`/marketing/ads?error=${encodeURIComponent(msg(e))}`); }
  revalidatePath("/marketing/ads");
  redirect("/marketing/ads?notice=Ads+synchronisées");
}

export async function addManualSpendAction(fd: FormData) {
  await requireSection("marketing");
  const spend = n(fd, "spend");
  const campaign = s(fd, "campaign");
  if (!campaign || spend <= 0) redirect("/marketing/ads?error=Indique+une+campagne+et+un+montant");
  await addManualSpend({ platform: s(fd, "platform") || "OTHER", campaign, date: d(fd, "date") || new Date(), spend, leads: n(fd, "leads") });
  revalidatePath("/marketing/ads");
  redirect("/marketing/ads?notice=Dépense+ajoutée");
}

export async function setIdeaStatus(id: string, status: string) {
  await requireSection("marketing");
  const allowed = ["IDEA", "DRAFT", "SCHEDULED", "PUBLISHED", "FAILED"];
  if (!allowed.includes(status)) return;
  const idea = await db.contentIdea.findUniqueOrThrow({ where: { id } });
  await db.contentIdea.update({
    where: { id },
    data: {
      status: status as IdeaStatus,
      // programmée sans date : demain à 9 h, modifiable ensuite
      scheduledAt: status === "SCHEDULED" && !idea.scheduledAt ? new Date(new Date().setHours(33, 0, 0, 0)) : undefined,
      publishedAt: status === "PUBLISHED" && !idea.publishedAt ? new Date() : undefined,
    },
  });
  revalidatePath("/marketing/idees");
}
