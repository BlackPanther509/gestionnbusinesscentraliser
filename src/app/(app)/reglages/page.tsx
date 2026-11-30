import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { PageHeader, Card, Badge, Empty, Notice, Tabs } from "@/components/ui";
import { Submit, CopyField } from "@/components/forms";
import { saveSettings, saveUser, saveOffer, runJob } from "@/app/actions/settings";
import { setupCalendlyAction } from "@/app/actions/sales";
import { logout } from "@/app/actions/auth";
import { INTEGRATIONS, appUrl, webhookToken } from "@/lib/config";
import { DEFAULT_CONTRACT } from "@/lib/business";
import { dateTimeFr, eur } from "@/lib/utils";

const ROLES = { ADMIN: "Admin", SETTER: "Setter", CLOSER: "Closer", DELIVERY: "Delivery" };

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ tab?: string; notice?: string; error?: string; welcome?: string }> }) {
  const me = await requireUser(["ADMIN"]);
  const sp = await searchParams;
  const tab = sp.tab || (sp.welcome ? "integrations" : "general");
  const [settings, users, offers, runs] = await Promise.all([db.setting.findMany(), db.user.findMany({ orderBy: { createdAt: "asc" } }), db.offer.findMany({ orderBy: { price: "desc" } }), db.agentRun.findMany({ orderBy: { startedAt: "desc" }, take: 40 })]);
  const val = (k: string) => settings.find((s) => s.key === k)?.value || "";
  const base = appUrl();
  const token = await webhookToken();
  const cronSecret = process.env.CRON_SECRET || val("CRON_SECRET");
  const tabs = [["general", "Général"], ["integrations", "Intégrations"], ["equipe", "Équipe"], ["offres", "Offres"], ["agents", "Agents & automatisations"]].map(([k, l]) => ({ href: `/reglages?tab=${k}`, label: l }));
  return (
    <>
      <PageHeader title="Réglages" subtitle={`Connecté en tant que ${me.name}`}>
        <form action={logout}><Submit className="btn-ghost">Se déconnecter</Submit></form>
      </PageHeader>
      {sp.welcome && <Notice tone="blue">🎉 Ton espace est créé ! Connecte maintenant tes outils. Chaque intégration est indépendante : tu peux commencer par Claude + Stripe + Calendly.</Notice>}
      {sp.notice && <Notice tone="green">{sp.notice}</Notice>}
      {sp.error && <Notice tone="red">{sp.error}</Notice>}
      <Tabs items={tabs} current={`/reglages?tab=${tab}`} />

      {tab === "general" && (
        <Card title="Entreprise">
          <form action={saveSettings} className="grid max-w-2xl grid-cols-1 gap-3">
            <input type="hidden" name="__tab" value="general" />
            <div><label className="label">Nom de l&apos;entreprise</label><input name="COMPANY_NAME" defaultValue={val("COMPANY_NAME")} className="input" /></div>
            <div><label className="label">Ta niche / ton activité (contexte pour l&apos;IA)</label><textarea name="BUSINESS_NICHE" defaultValue={val("BUSINESS_NICHE")} rows={3} className="input" placeholder="Ex : accompagnement de coachs business à structurer leur acquisition LinkedIn, offre 90 jours à 3 000 €" /></div>
            <div><label className="label">Objectif d&apos;encaissement mensuel (€) — affiché en bas du menu</label><input name="MONTHLY_GOAL" type="number" defaultValue={val("MONTHLY_GOAL")} className="input !w-48" placeholder="ex : 20000" /></div>
            <div><label className="label">Délai avant relance automatique d&apos;un prospect sans réponse (jours)</label><input name="FOLLOWUP_DAYS" type="number" defaultValue={val("FOLLOWUP_DAYS") || "3"} className="input !w-32" /></div>
            <div><label className="label">Génération quotidienne d&apos;idées de contenu par l&apos;IA</label><select name="AUTO_IDEAS" defaultValue={val("AUTO_IDEAS") || "on"} className="input !w-40"><option value="on">Activée</option><option value="off">Désactivée</option></select></div>
            <div><Submit>Enregistrer</Submit></div>
          </form>
        </Card>
      )}

      {tab === "integrations" && (
        <div className="space-y-4">
          <Card title="URLs à configurer dans tes outils">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 text-sm">
              <div><div className="label">Stripe → Développeurs → Webhooks</div><CopyField value={`${base}/api/webhooks/stripe`} /></div>
              <div><div className="label">Fathom → Settings → API → Webhook</div><CopyField value={`${base}/api/webhooks/fathom?token=${token}`} /></div>
              <div><div className="label">Unipile → Webhooks (messaging)</div><CopyField value={`${base}/api/webhooks/unipile?token=${token}`} /></div>
              <div><div className="label">Leads depuis Zapier / Make / site (POST JSON)</div><CopyField value={`${base}/api/webhooks/lead?token=${token}`} /></div>
              <div><div className="label">Calendly</div><form action={setupCalendlyAction}><Submit className="btn-ghost" pendingText="Création…">Créer le webhook Calendly automatiquement</Submit></form></div>
            </div>
          </Card>
          <form action={saveSettings} className="space-y-4">
            <input type="hidden" name="__tab" value="integrations" />
            {INTEGRATIONS.map((g) => (
              <Card key={g.group} title={g.group} action={g.keys.every((k) => val(k.key) || process.env[k.key]) ? <Badge tone="green">Connecté</Badge> : g.keys.some((k) => val(k.key) || process.env[k.key]) ? <Badge tone="amber">Partiel</Badge> : <Badge>Non configuré</Badge>}>
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  {g.keys.map((k) => {
                    const fromEnv = !!process.env[k.key];
                    const set = !!val(k.key);
                    return (
                      <div key={k.key}>
                        <label className="label">{k.label} <code className="text-[10px] text-zinc-400">{k.key}</code></label>
                        {fromEnv ? <input disabled value="défini par variable d'environnement" className="input !bg-zinc-50" /> :
                          <input name={k.key} type={k.secret ? "password" : "text"} defaultValue={set ? (k.secret ? "••••••••" : val(k.key)) : ""} className="input" autoComplete="off" />}
                        {k.help && <p className="mt-1 text-[11px] text-zinc-400">{k.help.replace("{APP_URL}", base).replace("{WEBHOOK_TOKEN}", token)}</p>}
                        {set && !fromEnv && <label className="mt-1 flex items-center gap-1 text-[11px] text-zinc-400"><input type="checkbox" name={`__clear_${k.key}`} /> effacer</label>}
                      </div>
                    );
                  })}
                </div>
              </Card>
            ))}
            <div className="sticky bottom-4"><Submit>Enregistrer les intégrations</Submit></div>
          </form>
        </div>
      )}

      {tab === "equipe" && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <Card title="Membres" className="lg:col-span-2">
            <div className="space-y-3">{users.map((u) => (
              <form key={u.id} action={saveUser} className="grid grid-cols-2 items-end gap-2 border-b border-zinc-100 pb-3 md:grid-cols-7">
                <input type="hidden" name="id" value={u.id} />
                <div className="md:col-span-2"><label className="label">Nom</label><input name="name" defaultValue={u.name} className="input" /></div>
                <div className="md:col-span-2"><label className="label">Email</label><input name="email" defaultValue={u.email} className="input" /></div>
                <div><label className="label">Rôle</label><select name="role" defaultValue={u.role} className="input">{Object.entries(ROLES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
                <div><label className="label">% setter</label><input name="setterRate" type="number" step="0.1" defaultValue={u.setterRate} className="input" /></div>
                <div><label className="label">% closer</label><input name="closerRate" type="number" step="0.1" defaultValue={u.closerRate} className="input" /></div>
                <div className="md:col-span-3"><label className="label">Nouveau mot de passe</label><input name="password" type="password" className="input" placeholder="laisser vide" /></div>
                <label className="flex items-center gap-1 text-sm"><input type="checkbox" name="active" defaultChecked={u.active} /> actif</label>
                <Submit className="btn-ghost">Enregistrer</Submit>
              </form>
            ))}</div>
          </Card>
          <Card title="Ajouter un membre">
            <form action={saveUser} className="space-y-2">
              <input name="name" placeholder="Nom" required className="input" />
              <input name="email" type="email" placeholder="Email" required className="input" />
              <input name="password" type="password" placeholder="Mot de passe (8+)" required className="input" />
              <select name="role" className="input">{Object.entries(ROLES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
              <div className="grid grid-cols-2 gap-2"><input name="setterRate" type="number" step="0.1" placeholder="% setter" className="input" /><input name="closerRate" type="number" step="0.1" placeholder="% closer" className="input" /></div>
              <p className="text-xs text-zinc-500">L&apos;email doit correspondre à celui de son compte Calendly (closers) pour l&apos;attribution automatique des RDV.</p>
              <Submit>Ajouter</Submit>
            </form>
          </Card>
        </div>
      )}

      {tab === "offres" && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {[...offers, null].map((o) => (
            <Card key={o?.id || "new"} title={o ? `${o.name} — ${eur(o.price)}` : "Nouvelle offre"} action={o && !o.active ? <Badge tone="red">archivée</Badge> : null}>
              <form action={saveOffer} className="grid grid-cols-2 gap-2">
                {o && <input type="hidden" name="id" value={o.id} />}
                <div className="col-span-2"><label className="label">Nom</label><input name="name" defaultValue={o?.name} required className="input" /></div>
                <div><label className="label">Prix (€)</label><input name="price" type="number" step="0.01" defaultValue={o?.price} required className="input" /></div>
                <div><label className="label">Durée (jours)</label><input name="durationDays" type="number" defaultValue={o?.durationDays ?? 90} className="input" /></div>
                <div><label className="label">Heures de suivi incluses</label><input name="hoursIncluded" type="number" step="0.5" defaultValue={o?.hoursIncluded ?? 0} className="input" /></div>
                {o && <label className="flex items-center gap-1 text-sm"><input type="checkbox" name="active" defaultChecked={o.active} /> active</label>}
                <div className="col-span-2"><label className="label">Description</label><textarea name="description" defaultValue={o?.description} rows={2} className="input" /></div>
                <div className="col-span-2"><label className="label">Modèle de contrat — variables : {"{{client_name}} {{client_email}} {{offer_name}} {{amount}} {{installments}} {{start_date}} {{duration_days}} {{hours}} {{company_name}} {{today}}"}</label>
                  <textarea name="contractTemplate" defaultValue={o?.contractTemplate || DEFAULT_CONTRACT} rows={8} className="input font-mono !text-xs" /></div>
                <div><Submit>{o ? "Enregistrer" : "Créer l'offre"}</Submit></div>
              </form>
            </Card>
          ))}
        </div>
      )}

      {tab === "agents" && (
        <div className="space-y-4">
          <Card title="Planification automatique">
            <p className="mb-3 text-sm text-zinc-600">Sur Vercel, les tâches sont déclenchées automatiquement (voir <code>vercel.json</code>). Ailleurs, programme un appel HTTP (cron-job.org, GitHub Actions…) :</p>
            {cronSecret ? <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
              <div><div className="label">Toutes les heures : publications programmées, relances, synchro réseaux</div><CopyField value={`${base}/api/cron/hourly?secret=${cronSecret}`} /></div>
              <div><div className="label">Chaque matin : veille, idées, banque, appels, compta</div><CopyField value={`${base}/api/cron/daily?secret=${cronSecret}`} /></div>
            </div> : <form action={saveSettings} className="flex gap-2"><input type="hidden" name="__tab" value="agents" /><input name="CRON_SECRET" defaultValue={crypto.randomUUID().replace(/-/g, "")} className="input font-mono" /><Submit>Définir le secret cron</Submit></form>}
          </Card>
          <Card title="Lancer un agent maintenant">
            <div className="flex flex-wrap gap-2">
              {[["veille-concurrentielle", "🔎 Veille concurrentielle"], ["idees-contenu", "💡 Idées de contenu"], ["relances-prospection", "🔁 Relances prospection"], ["categorisation-compta", "🧾 Catégorisation compta"], ["synchro-reseaux", "📊 Synchro réseaux"]].map(([k, l]) => (
                <form key={k} action={runJob.bind(null, k)}><Submit className="btn-ghost" pendingText="En cours…">{l}</Submit></form>
              ))}
            </div>
          </Card>
          <Card title="Historique d'exécution">
            {runs.length ? <table className="table"><thead><tr><th>Date</th><th>Agent</th><th>Statut</th><th>Résultat</th></tr></thead><tbody>
              {runs.map((r) => <tr key={r.id}><td className="whitespace-nowrap">{dateTimeFr(r.startedAt)}</td><td className="font-medium">{r.job}</td><td><Badge tone={r.status === "OK" ? "green" : r.status === "ERROR" ? "red" : "blue"}>{r.status}</Badge></td><td className="max-w-xl break-words text-xs text-zinc-600">{r.message}</td></tr>)}
            </tbody></table> : <Empty>Aucune exécution pour l&apos;instant</Empty>}
          </Card>
        </div>
      )}
    </>
  );
}
