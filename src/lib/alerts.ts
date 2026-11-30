import { db } from "./db";
import { getConfig, appUrl, setConfig } from "./config";
import { sendEmail, emailLayout } from "./email";
import { ask } from "./ai";
import { PLATFORM_LABEL, dateTimeFr } from "./utils";

const DAY = 24 * 36e5;

/** Leads entrés depuis plus de 24 h et jamais contactés. */
export function staleLeadsWhere(now = new Date()) {
  return { status: "NEW" as const, contactedAt: null, createdAt: { lt: new Date(now.getTime() - DAY) } };
}

/**
 * Envoie un email (rédigé par Claude si la clé est configurée) quand des prospects
 * attendent depuis plus de 24 h sans premier contact. Un lead n'est signalé qu'une fois.
 * Destinataires : le propriétaire (tous les leads) et chaque setter (ses leads).
 */
export async function sendStaleLeadAlerts() {
  const leads = await db.lead.findMany({ where: { ...staleLeadsWhere(), alertSentAt: null }, include: { setter: true }, orderBy: { createdAt: "asc" }, take: 50 });
  if (!leads.length) return "Aucun prospect en attente depuis plus de 24 h";
  const owner = await db.user.findFirst({ where: { role: "ADMIN", active: true }, orderBy: { createdAt: "asc" } });
  const groups = new Map<string, { email: string; name: string; leads: typeof leads }>();
  if (owner) groups.set(owner.id, { email: owner.email, name: owner.name, leads });
  for (const l of leads) if (l.setter && l.setter.id !== owner?.id && l.setter.active) {
    const g = groups.get(l.setter.id) || { email: l.setter.email, name: l.setter.name, leads: [] as typeof leads };
    g.leads.push(l); groups.set(l.setter.id, g);
  }
  const hasAI = !!(await getConfig("ANTHROPIC_API_KEY"));
  let sent = 0; const errors: string[] = [];
  for (const g of groups.values()) {
    const rows = g.leads.map((l) => `<li><b>${l.name}</b> — ${PLATFORM_LABEL[l.channel]} · entré le ${dateTimeFr(l.createdAt)} · en attente depuis ${Math.floor((Date.now() - l.createdAt.getTime()) / 36e5)} h${l.setter ? ` · ${l.setter.name}` : " · non assigné"} — <a href="${appUrl()}/prospection/inbox?lead=${l.id}">contacter</a></li>`).join("");
    let intro = `${g.leads.length} prospect(s) attendent un premier contact depuis plus de 24 h. Chaque heure de plus fait baisser tes chances de les convertir.`;
    if (hasAI) {
      intro = await ask(
        `Rédige 3 à 4 phrases en français, ton direct et motivant, pour ${g.name.split(" ")[0]}, qui gère la prospection.
${g.leads.length} prospects attendent un premier contact depuis plus de 24 h :
${g.leads.map((l) => `- ${l.name} (${PLATFORM_LABEL[l.channel]}, ${l.medium}, en attente depuis ${Math.floor((Date.now() - l.createdAt.getTime()) / 36e5)} h${l.notes ? `, notes : ${l.notes.slice(0, 120)}` : ""})`).join("\n")}
Dis lesquels traiter en premier et pourquoi, et rappelle l'enjeu de la rapidité. Pas de formule de politesse, pas de liste, texte brut.`,
        { effort: "low", maxTokens: 1500 },
      ).catch(() => intro);
    }
    const r = await sendEmail(g.email, `⏱ ${g.leads.length} prospect(s) non contacté(s) depuis plus de 24 h`, emailLayout(
      "Des prospects t'attendent",
      `<p>${intro.replace(/\n/g, "<br>")}</p><ul style="padding-left:18px;margin-top:12px">${rows}</ul>`,
      { label: "Ouvrir la messagerie", url: `${appUrl()}/prospection/vitesse` },
    ));
    if (r.ok) sent++; else errors.push(r.error || "erreur");
  }
  if (sent) await db.lead.updateMany({ where: { id: { in: leads.map((l) => l.id) } }, data: { alertSentAt: new Date() } });
  return `${leads.length} prospect(s) en retard · ${sent} email(s) envoyé(s)${errors.length ? ` · échec : ${errors[0]}` : ""}`;
}

/** Vérification légère déclenchée pendant l'utilisation de l'app (au plus toutes les 15 min),
 *  en plus du cron : l'alerte part même sans tâche planifiée horaire. */
export async function maybeCheckAlerts() {
  const last = Number((await getConfig("ALERTS_LAST_CHECK")) || 0);
  if (Date.now() - last < 15 * 60e3) return;
  await setConfig("ALERTS_LAST_CHECK", String(Date.now()));
  await sendStaleLeadAlerts().catch(() => {});
  // clés encore stockées en clair (anciennes saisies) : chiffrées automatiquement
  const { encryptStoredSecrets } = await import("./config");
  await encryptStoredSecrets().catch(() => {});
  const { lastHealth, runHealthChecks } = await import("./health");
  const h = await lastHealth();
  if (!h || Date.now() - new Date(h.at).getTime() > 30 * 60e3) await runHealthChecks().catch(() => {});
}
