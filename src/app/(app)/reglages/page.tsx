import { TwoFactor } from "@/components/mfa";
import { headers } from "next/headers";
/* eslint-disable @next/next/no-img-element -- photos de profil en data URL */
import { db } from "@/lib/db";
import { requireUser, isOwner } from "@/lib/auth";
import { SECTIONS, allowedSections, OWNER_ONLY } from "@/lib/permissions";
import { AvatarUpload } from "./avatar";
import { PageHeader, Card, Badge, Empty, Notice, Tabs } from "@/components/ui";
import { Submit, CopyField } from "@/components/forms";
import { saveSettings, saveOffer, runJob, saveProfile, emailPasswordLink, inviteMember, updateMember, resendInvite, testIntegrations, logoutEverywhere, revokeMember, deleteMember } from "@/app/actions/settings";
import { lastHealth } from "@/lib/health";
import { decrypt } from "@/lib/crypto";
import { setupCalendlyAction } from "@/app/actions/sales";
import { logout } from "@/app/actions/auth";
import { INTEGRATIONS, appUrl, webhookToken } from "@/lib/config";
import { DEFAULT_CONTRACT } from "@/lib/business";
import { dateTimeFr, eur } from "@/lib/utils";

const ROLES = { ADMIN: "Admin", SETTER: "Setter", CLOSER: "Closer", DELIVERY: "Delivery" };

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ tab?: string; notice?: string; error?: string; welcome?: string }> }) {
  const me = await requireUser();
  const sp = await searchParams;
  const admin = me.role === "ADMIN";
  const owner = await isOwner(me);
  // un membre non administrateur n'a accès qu'à son profil
  const tab = !admin ? "profil" : sp.tab || (sp.welcome ? "integrations" : "general");
  const [settings, users, offers, runs] = await Promise.all([db.setting.findMany(), db.user.findMany({ orderBy: { createdAt: "asc" } }), db.offer.findMany({ orderBy: { price: "desc" } }), db.agentRun.findMany({ orderBy: { startedAt: "desc" }, take: 40 })]);
  const val = (k: string) => decrypt(settings.find((s) => s.key === k)?.value || "") || "";
  const health = tab === "integrations" ? await lastHealth() : null;
  const base = appUrl();
  const here = `https://${(await headers()).get("host")}`;
  const token = await webhookToken();
  const cronSecret = process.env.CRON_SECRET || val("CRON_SECRET");
  const tabs = (admin ? [["profil", "Mon profil"], ["general", "Général"], ["integrations", "Intégrations"], ["equipe", "Équipe & accès"], ["offres", "Offres"], ["agents", "Agents & automatisations"]] : [["profil", "Mon profil"]]).map(([k, l]) => ({ href: `/reglages?tab=${k}`, label: l }));
  return (
    <>
      <PageHeader title={admin ? "Réglages" : "Mon profil"} subtitle={`Connecté en tant que ${me.name}`}>
        <form action={logout}><Submit className="btn-ghost">Se déconnecter</Submit></form>
      </PageHeader>
      {sp.welcome && <Notice tone="blue">🎉 Ton espace est créé ! Connecte maintenant tes outils. Chaque intégration est indépendante : tu peux commencer par Claude + Stripe + Calendly.</Notice>}
      {sp.notice && <Notice tone="green">{sp.notice}</Notice>}
      {sp.error && <Notice tone="red">{sp.error}</Notice>}
      <Tabs items={tabs} current={`/reglages?tab=${tab}`} />

      {tab === "profil" && (
        <Card title="Mon profil" className="max-w-2xl">
          <form action={saveProfile} className="grid gap-4">
            <AvatarUpload current={me.avatarUrl} name={me.name} />
            <div><label className="label">Nom affiché</label><input name="name" defaultValue={me.name} className="input" /></div>
            <div><label className="label">Email</label><input value={me.email} disabled className="input opacity-70" /></div>
            <div><Submit>Enregistrer mon profil</Submit></div>
          </form>
          <div className="mt-5 border-t border-zinc-200 pt-4">
            <div className="text-[13px] font-semibold">Mot de passe</div>
            <p className="mt-1 text-[12.5px] text-muted">Tu reçois un lien à {me.email} pour en choisir un nouveau. L&apos;ancien n&apos;est pas demandé.</p>
            <form action={emailPasswordLink} className="mt-2"><Submit className="btn-ghost">Changer mon mot de passe par email</Submit></form>
          </div>
          <div className="mt-5 border-t border-zinc-200 pt-4">
            <div className="mb-2 text-[13px] font-semibold">Double authentification</div>
            <TwoFactor enabled={!!me.totpEnabledAt} left={me.backupCodes.length} />
          </div>
          <div className="mt-5 border-t border-zinc-200 pt-4">
            <div className="text-[13px] font-semibold">Sécurité</div>
            <p className="mt-1 text-[12.5px] text-muted">Téléphone perdu ou doute sur un appareil ? Déconnecte ton compte partout. Changer ton mot de passe le fait aussi automatiquement.</p>
            <form action={logoutEverywhere} className="mt-2"><Submit className="btn-ghost" confirm="Déconnecter tous tes appareils, y compris celui-ci ?">Déconnecter tous les appareils</Submit></form>
          </div>
        </Card>
      )}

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

      {tab === "integrations" && !owner && (
        <Notice tone="amber">Seul le propriétaire du compte peut voir et modifier les clés API.</Notice>
      )}
      {tab === "integrations" && owner && (
        <div className="space-y-4">
          <Card title="État des connexions" action={<form action={testIntegrations}><Submit className="btn" pendingText="Test en cours…">Tester toutes les connexions</Submit></form>}>
            {health ? (
              <ul className="divide-y divide-zinc-200">
                {health.checks.map((c) => (
                  <li key={c.key} className="flex items-start gap-3 py-2.5">
                    <i className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: c.ok ? "var(--good)" : "var(--tomato)" }} aria-hidden="true" />
                    <div className="min-w-0">
                      <div className="text-[13.5px] font-semibold">{c.label}</div>
                      <div className="text-[12.5px] text-muted">{c.detail}</div>
                      {!c.ok && c.fix && <div className="mt-0.5 text-[12.5px] font-medium">→ {c.fix}</div>}
                    </div>
                  </li>
                ))}
                <li className="pt-2.5 text-[11.5px] text-muted">Dernier test : {dateTimeFr(new Date(health.at))}</li>
              </ul>
            ) : <p className="text-[13px] text-muted">Clique sur « Tester toutes les connexions » : chaque clé est vérifiée auprès de son service, avec la correction à faire si elle ne marche pas.</p>}
          </Card>
          <Notice tone="green">🔒 Tes clés sont chiffrées dans la base (AES-256) et ne sont jamais renvoyées au navigateur. Seul le propriétaire peut les voir ou les modifier.</Notice>
          <Card title="URLs à configurer dans tes outils">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 text-sm">
              <div><div className="label">Stripe → Développeurs → Webhooks</div><CopyField value={`${base}/api/webhooks/stripe`} /></div>
              <div><div className="label">Fathom → Settings → API → Webhook</div><CopyField value={`${base}/api/webhooks/fathom?token=${token}`} /></div>
              <div><div className="label">Meta → Instagram → Configurez les webhooks → URL de rappel</div><CopyField value={`${base}/api/webhooks/instagram`} /></div>
              <div><div className="label">Meta → Instagram → Configurez les webhooks → Vérifier le token</div><CopyField value={token} /></div>
              <div><div className="label">Unipile → Webhooks (messaging)</div><CopyField value={`${base}/api/webhooks/unipile?token=${token}`} /></div>
              <div><div className="label">Leads depuis Zapier / Make / site (POST JSON)</div><CopyField value={`${base}/api/webhooks/lead?token=${token}`} /></div>
              <div><div className="label">TikTok → Login Kit → Redirect URI (Web)</div><CopyField value={`${here}/api/oauth/tiktok/callback`} /></div>
              <div><div className="label">TikTok (après avoir enregistré les 2 clés)</div><a href="/api/oauth/tiktok/start" className="btn">Connecter mon compte TikTok</a></div>
              <div><div className="label">YouTube → client OAuth → URI de redirection autorisé</div><CopyField value={`${here}/api/oauth/youtube/callback`} /></div>
              <div><div className="label">YouTube (après avoir enregistré l&apos;ID client et le code secret)</div><a href="/api/oauth/youtube/start" className="btn">Connecter ma chaîne YouTube</a></div>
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
                          <input name={k.key} type={k.secret ? "password" : "text"} defaultValue={set && !k.secret ? val(k.key) : ""} placeholder={set && k.secret ? `•••• enregistrée (…${val(k.key).slice(-4)}) — colle une nouvelle valeur pour la remplacer` : ""} className="input" autoComplete="new-password" spellCheck={false} />}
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
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
          <Card title="Membres et accès" className="xl:col-span-2" action={!owner ? <Badge tone="amber">Lecture seule : seul le propriétaire modifie</Badge> : <Badge tone="green">Tu es le propriétaire</Badge>}>
            <div className="space-y-4">{users.map((u, i) => {
              const isOwnerRow = i === 0 && u.role === "ADMIN";
              const secs = allowedSections(u);
              return (
                <form key={u.id} action={updateMember} className="rounded-[20px] border border-zinc-200 p-4">
                  <input type="hidden" name="id" value={u.id} />
                  <fieldset disabled={!owner} className="grid gap-3">
                    <div className="flex flex-wrap items-center gap-3">
                      {u.avatarUrl ? <img src={u.avatarUrl} alt="" className="h-10 w-10 rounded-full object-cover" /> : <span className="av av--md av--t1">{u.name.slice(0, 2).toUpperCase()}</span>}
                      <div className="min-w-0 flex-1"><b className="block">{u.name}</b><small className="text-muted">{u.email}</small></div>
                      {isOwnerRow ? <Badge tone="green">Propriétaire</Badge> : u.joinedAt || !u.inviteToken ? <Badge tone="green">Actif</Badge> : <Badge tone="amber">Invitation en attente</Badge>}
                      {!u.active && <Badge tone="red">Désactivé</Badge>}
                    </div>
                    <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
                      <div className="col-span-2"><label className="label">Nom</label><input name="name" defaultValue={u.name} className="input" /></div>
                      <div><label className="label">Rôle</label><select name="role" defaultValue={u.role} className="input">{Object.entries(ROLES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
                      <div className="grid grid-cols-2 gap-2"><div><label className="label">% setter</label><input name="setterRate" type="number" step="0.1" defaultValue={u.setterRate} className="input" /></div><div><label className="label">% closer</label><input name="closerRate" type="number" step="0.1" defaultValue={u.closerRate} className="input" /></div></div>
                    </div>
                    {u.role !== "ADMIN" ? (
                      <div><div className="label">Sections accessibles</div>
                        <div className="flex flex-wrap gap-2">{SECTIONS.filter((x) => !OWNER_ONLY.includes(x.key)).map((x) => (
                          <label key={x.key} className="chip cursor-pointer"><input type="checkbox" name="sections" value={x.key} defaultChecked={secs.includes(x.key)} className="check !h-4 !w-4 !rounded-[5px]" /> {x.label}</label>
                        ))}</div><p className="mt-1.5 text-[11.5px] text-muted">Ona et la banque/les finances sont réservés au propriétaire.</p></div>
                    ) : <p className="text-[12.5px] text-muted">Administrateur : accès à toutes les sections.</p>}
                    <div className="flex flex-wrap items-center gap-3">
                      {owner && u.active && <Submit className="btn btn--ink btn-sm">Enregistrer les accès</Submit>}
                    </div>
                  </fieldset>
                  {owner && !isOwnerRow && (
                    <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-zinc-200 pt-3">
                      {u.active
                        ? <Submit formAction={revokeMember.bind(null, u.id)} className="btn-ghost btn-sm" confirm={`Retirer tout accès à ${u.name} ? Il sera déconnecté immédiatement de tous ses appareils et ne pourra revenir que si tu le réinvites.`}>Retirer l&apos;accès</Submit>
                        : <span className="text-[12.5px] text-muted">Plus aucun accès. Pour le faire revenir, réinvite-le avec le même email (formulaire « Inviter un membre »).</span>}
                      <Submit formAction={deleteMember.bind(null, u.id)} className="btn-danger" confirm={`Supprimer DÉFINITIVEMENT le compte de ${u.name} ? Ses leads, RDV et ventes restent dans l'app (sans responsable), mais son compte et ses commissions sont effacés. Action irréversible.`}>Supprimer définitivement</Submit>
                    </div>
                  )}
                  {owner && u.active && u.inviteToken && !u.joinedAt && (
                    <div className="mt-3 grid gap-2 border-t border-zinc-200 pt-3">
                      <div className="label">Lien d&apos;invitation (si l&apos;email n&apos;est pas arrivé)</div>
                      <CopyField value={`${base}/invitation/${u.inviteToken}`} />
                      <div className="flex flex-wrap gap-2">
                        {(() => {
                          const link = `${base}/invitation/${u.inviteToken}`;
                          const txt = `Salut ${u.name.split(" ")[0]} ! Voici ton accès à notre espace de travail. Clique sur ce lien pour créer ton mot de passe : ${link}`;
                          return (<>
                            <a href={`https://wa.me/?text=${encodeURIComponent(txt)}`} target="_blank" rel="noreferrer" className="btn-ghost btn-sm">Envoyer par WhatsApp</a>
                            <a href={`sms:?&body=${encodeURIComponent(txt)}`} className="btn-ghost btn-sm">Par SMS</a>
                            <a href={`mailto:${u.email}?subject=${encodeURIComponent("Ton accès à l'espace de travail")}&body=${encodeURIComponent(txt)}`} className="btn-ghost btn-sm">Depuis ma boîte mail</a>
                          </>);
                        })()}
                      </div>
                      <button formAction={resendInvite.bind(null, u.id)} className="btn-ghost btn-sm w-fit">Renvoyer l&apos;email d&apos;invitation</button>
                    </div>
                  )}
                </form>
              );
            })}</div>
          </Card>
          {owner && (
            <Card title="Inviter un membre">
              <form action={inviteMember} className="grid gap-3">
                <input name="name" placeholder="Nom" required className="input" />
                <input name="email" type="email" placeholder="Email" required className="input" />
                <select name="role" defaultValue="SETTER" className="input">{Object.entries(ROLES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
                <div className="grid grid-cols-2 gap-2"><input name="setterRate" type="number" step="0.1" placeholder="% setter" className="input" /><input name="closerRate" type="number" step="0.1" placeholder="% closer" className="input" /></div>
                <div><div className="label">Sections accessibles</div>
                  <div className="flex flex-wrap gap-2">{SECTIONS.filter((x) => !OWNER_ONLY.includes(x.key)).map((x) => (
                    <label key={x.key} className="chip cursor-pointer"><input type="checkbox" name="sections" value={x.key} defaultChecked={["prospection", "savoir"].includes(x.key)} className="check !h-4 !w-4 !rounded-[5px]" /> {x.label}</label>
                  ))}</div></div>
                <p className="text-xs text-muted">Il reçoit un email avec un lien personnel pour choisir son mot de passe. Pour un closer, utilise le même email que son compte Calendly (attribution automatique des RDV).</p>
                <Submit>Envoyer l&apos;invitation</Submit>
              </form>
            </Card>
          )}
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
              {[["veille-concurrentielle", "🔎 Veille concurrentielle"], ["idees-contenu", "💡 Idées de contenu"], ["relances-prospection", "🔁 Relances prospection"], ["categorisation-compta", "🧾 Catégorisation compta"], ["synchro-reseaux", "📊 Synchro réseaux"], ["alerte-leads-24h", "⏱ Alerte leads non contactés"], ["synchro-ads", "📣 Synchro Ads"]].map(([k, l]) => (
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
