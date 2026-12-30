import { NextResponse } from "next/server";
import { runAgent, runCompetitorWatch, generateContentIdeas, scheduleFollowUps, categorizeTransactions } from "@/lib/agents";
import { syncAllSocial, publishIdea } from "@/lib/integrations/social";
import { syncFathom } from "@/lib/integrations/fathom";
import { db } from "@/lib/db";
import { sendStaleLeadAlerts } from "@/lib/alerts";
import { syncMetaAds } from "@/lib/integrations/ads";
import { same } from "@/lib/totp";
import { getConfig } from "@/lib/config";

export const maxDuration = 300;

async function authorized(req: Request) {
  const secret = process.env.CRON_SECRET || (await getConfig("CRON_SECRET"));
  if (!secret) return false;
  const url = new URL(req.url);
  return same(req.headers.get("authorization") || "", `Bearer ${secret}`) || same(url.searchParams.get("secret") || "", secret);
}

/** /api/cron/hourly : publications programmées, relances, synchro réseaux
 *  /api/cron/daily  : veille concurrentielle, idées de contenu, banque, appels, compta */
export async function GET(req: Request, { params }: { params: Promise<{ job: string }> }) {
  if (!(await authorized(req))) return NextResponse.json({ error: "non autorisé" }, { status: 401 });
  const { job } = await params;
  const out: Record<string, unknown> = {};
  const step = async (name: string, fn: () => Promise<unknown>) => {
    try { out[name] = await runAgent(name, fn); } catch (e) { out[name] = `erreur : ${(e as Error).message}`; }
  };
  const hasAI = !!(await getConfig("ANTHROPIC_API_KEY"));

  if (job === "hourly" || job === "daily") {
    await step("publication-programmee", async () => {
      const due = await db.contentIdea.findMany({ where: { status: "SCHEDULED", scheduledAt: { lte: new Date() } } });
      for (const i of due) await publishIdea(i.id);
      return `${due.length} publication(s)`;
    });
    await step("relances-prospection", scheduleFollowUps);
    await step("alerte-leads-24h", sendStaleLeadAlerts);
    await step("synchro-reseaux", syncAllSocial);
  }
  if (job === "daily") {
    if (await getConfig("MERCURY_API_TOKEN")) await step("synchro-mercury", async () => { const { syncMercury } = await import("@/lib/integrations/mercury"); return `${await syncMercury()} opérations Mercury`; });
    if (await getConfig("AIRWALLEX_API_KEY")) await step("synchro-airwallex", async () => { const { syncAirwallex } = await import("@/lib/integrations/airwallex"); return `${await syncAirwallex()} opérations Airwallex`; });
    if (await getConfig("META_ADS_ACCOUNT_ID")) await step("synchro-ads", () => syncMetaAds(3));
    if (await getConfig("INSTAGRAM_DM_TOKEN")) await step("synchro-instagram-dm", async () => { const { syncInstagramMessages } = await import("@/lib/integrations/instagram"); return `${await syncInstagramMessages()} message(s) Instagram`; });
    if ((await getConfig("UNIPILE_API_KEY")) && !(await getConfig("INSTAGRAM_DM_ID")) && !(await getConfig("INSTAGRAM_DM_TOKEN"))) await step("synchro-messagerie", async () => { const { syncUnipile } = await import("@/lib/integrations/unipile"); const { syncYouTubeComments } = await import("@/lib/conversations"); return `${await syncUnipile()} messages, ${await syncYouTubeComments().catch(() => 0)} commentaires YouTube`; });
    else if (await getConfig("YOUTUBE_API_KEY")) await step("commentaires-youtube", async () => { const { syncYouTubeComments } = await import("@/lib/conversations"); return `${await syncYouTubeComments()} commentaires YouTube`; });
    // compte rendu bancaire : chaque lundi matin, pour la semaine écoulée (lundi → dimanche)
    if (new Date().getDay() === 1 && (await getConfig("RESEND_API_KEY"))) await step("compte-rendu-banque", async () => { const { sendWeeklyReport } = await import("@/lib/comptable"); return sendWeeklyReport(); });
    if (await getConfig("FATHOM_API_KEY")) await step("synchro-appels", async () => `${await syncFathom()} appels`);
    if (hasAI) {
      await step("categorisation-compta", async () => `${await categorizeTransactions()} opérations catégorisées`);
      await step("veille-concurrentielle", runCompetitorWatch);
      if ((await getConfig("AUTO_IDEAS")) !== "off") await step("idees-contenu", () => generateContentIdeas(7, true));
    }
  }
  if (!["hourly", "daily"].includes(job)) return NextResponse.json({ error: "job inconnu" }, { status: 404 });
  return NextResponse.json({ ok: true, job, out });
}
