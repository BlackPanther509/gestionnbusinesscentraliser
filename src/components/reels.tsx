"use client";
/* eslint-disable @next/next/no-img-element -- couvertures servies par /api/reels, déjà à la bonne taille */
import dynamic from "next/dynamic";
import { useEffect, useRef, useState, useTransition } from "react";
import { Bookmark, Check, ChevronLeft, ChevronRight, ExternalLink, Eye, Heart, Images, MessageCircle, Mic, Play, Plus, Send, Sparkles, X } from "lucide-react";
import { addVariant, analyseVideo, saveTranscript, writeVariants } from "@/app/actions/marketing";
import type { FullDetail } from "@/lib/integrations/reels";
import type { Variant } from "@/lib/variants-ai";
import { ADVICE, cluesOf, median, PLAN_CARROUSEL, PLAN_VARIANTES, VERDICT_LABEL, type Verdict } from "@/lib/variants";
import { cn, num, PLATFORM_LABEL } from "@/lib/utils";

const CurveC = dynamic(() => import("./charts").then((m) => m.CurveC), { ssr: false, loading: () => <div className="reel-chart__wait" /> });

export type Reel = {
  id: string; platform: "INSTAGRAM" | "TIKTOK" | "YOUTUBE"; long: boolean; carousel: boolean; group: string; handle: string; externalId: string; url: string | null; caption: string; date: string; at: number;
  views: number; likes: number; comments: number; shares: number | null; saves: number | null; reach: number | null; avgWatch: number | null; totalWatch: number | null;
  duration: number | null; avgPct: number | null; skipRate: number | null; reposts: number | null; subscribers: number | null; leads: number; engagement: number;
  vsMedian: number | null; verdict: Verdict; versus: Record<string, number | null>;
};
type Tab = "stats" | "courbes" | "analyse" | "variantes";
type Loaded = FullDetail | "erreur" | null;

const compact = new Intl.NumberFormat("fr-FR", { notation: "compact", maximumFractionDigits: 1 });
const dec = (n: number) => n.toLocaleString("fr-FR", { maximumFractionDigits: 1 });
const time = (s: number | null) => {
  if (s === null) return null;
  if (s < 60) return `${dec(s)} s`;
  if (s < 3600) return `${Math.floor(s / 60)} min ${String(Math.floor(s % 60)).padStart(2, "0")}`;
  return `${Math.floor(s / 3600)} h ${String(Math.floor((s % 3600) / 60)).padStart(2, "0")}`;
};
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const netOf = (r: Reel) => r.carousel ? "Carrousel" : (r.platform === "YOUTUBE" && !r.long ? "YouTube Short" : PLATFORM_LABEL[r.platform]);
const shortOf = (r: Reel) => r.caption.split("\n")[0].replace(/#\S+/g, "").trim() || `${r.carousel ? "Carrousel" : "Vidéo"} du ${r.date}`;

function Cover({ reel }: { reel: Reel }) {
  const [ok, setOk] = useState(true);
  if (!ok) return <span className="reel__nocover">{reel.caption || "Couverture indisponible"}</span>;
  return <img src={`/api/reels/${reel.id}/cover`} alt="" loading="lazy" decoding="async" onError={() => setOk(false)} />;
}

/** Les slides d'un carrousel, à faire défiler au doigt, au clavier ou avec les flèches. */
function Slides({ reel }: { reel: Reel }) {
  const [slides, setSlides] = useState<{ video: boolean }[] | "erreur" | null>(null);
  const [at, setAt] = useState(0);
  const track = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const stop = new AbortController();
    fetch(`/api/reels/${reel.id}/slides`, { signal: stop.signal }).then((r) => (r.ok ? r.json() : Promise.reject())).then(setSlides).catch(() => { if (!stop.signal.aborted) setSlides("erreur"); });
    return () => stop.abort();
  }, [reel.id]);
  if (slides === "erreur") return <span className="reel__nocover">Slides indisponibles ici : ouvre le carrousel sur Instagram.</span>;
  if (!slides) return <span className="reel__nocover">Chargement…</span>;
  const move = (n: number) => { const t = track.current; if (t) t.scrollTo({ left: n * t.clientWidth, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); };
  return (
    <div className="slides">
      <div ref={track} className="slides__track" tabIndex={0} role="group" aria-label={`Carrousel, ${slides.length} slides`}
        onScroll={(e) => setAt(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
        onKeyDown={(e) => { if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return; e.preventDefault(); e.stopPropagation(); move(Math.max(0, Math.min(slides.length - 1, at + (e.key === "ArrowRight" ? 1 : -1)))); }}>
        {slides.map((s, i) => <div key={i} className="slides__one">{s.video ? <video src={`/api/reels/${reel.id}/slide?n=${i}`} controls playsInline preload="metadata" /> : <img src={`/api/reels/${reel.id}/slide?n=${i}`} alt={`Slide ${i + 1} sur ${slides.length}`} loading={i < 2 ? "eager" : "lazy"} decoding="async" />}</div>)}
      </div>
      <span className="slides__count">{at + 1}/{slides.length}</span>
      {at > 0 && <button type="button" className="slides__btn slides__btn--prev" onClick={() => move(at - 1)} aria-label="Slide précédente"><ChevronLeft size={18} aria-hidden /></button>}
      {at < slides.length - 1 && <button type="button" className="slides__btn slides__btn--next" onClick={() => move(at + 1)} aria-label="Slide suivante"><ChevronRight size={18} aria-hidden /></button>}
    </div>
  );
}

/** Instagram : le fichier vidéo quand Meta le donne, sinon le lecteur intégré. TikTok et YouTube : leur lecteur officiel. */
function Player({ reel, onDuration }: { reel: Reel; onDuration: (s: number) => void }) {
  const [embed, setEmbed] = useState(false);
  if (reel.carousel) return <Slides reel={reel} />;
  if (reel.platform === "INSTAGRAM" && !embed)
    return <video src={`/api/reels/${reel.id}/video`} poster={`/api/reels/${reel.id}/cover`} controls autoPlay loop playsInline onError={() => setEmbed(true)} onLoadedMetadata={(e) => { if (Number.isFinite(e.currentTarget.duration)) onDuration(e.currentTarget.duration); }} />;
  const id = encodeURIComponent(reel.externalId);
  const src = reel.platform === "TIKTOK" ? `https://www.tiktok.com/player/v1/${id}?autoplay=1&loop=1&rel=0&description=0&music_info=0`
    : reel.platform === "YOUTUBE" ? `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&playsinline=1${reel.long ? "" : `&loop=1&playlist=${id}`}`
    : reel.url?.startsWith("https://www.instagram.com/") ? `${reel.url.split("?")[0].replace(/\/$/, "")}/embed/` : null;
  if (!src) return <span className="reel__nocover">Lecture impossible ici : ouvre la vidéo sur {PLATFORM_LABEL[reel.platform]}.</span>;
  return <iframe src={src} title={`Vidéo ${PLATFORM_LABEL[reel.platform]}`} allow="autoplay; fullscreen; encrypted-media; picture-in-picture" allowFullScreen />;
}

function Row({ label, value }: { label: string; value: string | null }) {
  return <div className="reel-row"><dt>{label}</dt><dd className={value === null ? "is-off" : undefined}>{value ?? "non fourni"}</dd></div>;
}

function Stats({ reel, duration }: { reel: Reel; duration: number | null }) {
  const pct = reel.avgPct ?? (reel.avgWatch !== null && duration ? (reel.avgWatch / duration) * 100 : null);
  return (
    <>
      <dl className="reel-rows">
        <Row label="Likes" value={num(reel.likes)} />
        <Row label="Commentaires" value={num(reel.comments)} />
        <Row label="Partages" value={reel.shares === null ? null : num(reel.shares)} />
        {reel.platform === "INSTAGRAM" && <Row label="Enregistrements" value={reel.saves === null ? null : num(reel.saves)} />}
        {reel.reposts !== null && <Row label="Republications" value={num(reel.reposts)} />}
        <Row label="Taux d'engagement" value={`${dec(reel.engagement)} %`} />
        {reel.reach !== null && <Row label="Comptes touchés" value={num(reel.reach)} />}
        {!reel.carousel && <Row label="Visionnage moyen" value={time(reel.avgWatch)} />}
        {!reel.carousel && <Row label="Part regardée en moyenne" value={pct === null ? null : `${dec(pct)} %`} />}
        {!reel.carousel && <Row label="Visionnage total" value={time(reel.totalWatch)} />}
        {duration !== null && <Row label="Durée de la vidéo" value={time(duration)} />}
        {reel.subscribers !== null && <Row label="Abonnés gagnés" value={num(reel.subscribers)} />}
        <Row label="Leads rattachés" value={num(reel.leads)} />
      </dl>
      {reel.caption && <p className="reel-info__caption">{reel.caption}</p>}
    </>
  );
}

function Gauge({ label, value, hint }: { label: string; value: number; hint: string }) {
  return (
    <div className="reel-gauge">
      <div><span>{label}</span><b>{dec(value)} %</b></div>
      <span className="reel-gauge__bar"><i style={{ width: `${Math.max(0, Math.min(100, value))}%` }} /></span>
      <p>{hint}</p>
    </div>
  );
}

function Curves({ reel, all, duration, detail, open }: { reel: Reel; all: Reel[]; duration: number | null; detail: Loaded; open: (id: string) => void }) {
  const d = detail === "erreur" ? null : detail;
  const len = duration || 0;
  const label = (at: number) => (len ? clock(at * len) : `${Math.round(at * 100)} %`);
  // la plus grosse chute, hors toute première seconde où tout le monde perd du public
  const drop = (d?.retention || []).reduce<{ a: number; b: number; lost: number } | null>((m, p, i, t) => {
    if (i < 3) return m;
    const lost = t[i - 3].pct - p.pct;
    return lost > (m?.lost ?? 0) ? { a: t[i - 3].at, b: p.at, lost } : m;
  }, null);
  const pct = reel.avgPct ?? (reel.avgWatch !== null && len ? (reel.avgWatch / len) * 100 : null);
  const mates = all.filter((r) => r.group === reel.group).sort((a, b) => a.at - b.at).slice(-24);
  const max = Math.max(1, ...mates.map((r) => r.views));
  return (
    <div className="reel-curves">
      {!reel.carousel && <section>
        <h3>Rétention</h3>
        {reel.platform === "TIKTOK" ? <p className="reel-note">TikTok ne partage pas la rétention avec les autres applications. Tu la trouves dans <a href="https://www.tiktok.com/tiktokstudio/content" target="_blank" rel="noreferrer">TikTok Studio</a>, dans les statistiques de la vidéo.</p>
          : reel.platform === "INSTAGRAM" ? (
            <>
              {reel.skipRate !== null && <Gauge label="Restent après 3 secondes" value={100 - reel.skipRate} hint="Mesure ta première phrase et ta première image." />}
              {pct !== null && <Gauge label="Part regardée en moyenne" value={pct} hint={`${time(reel.avgWatch)} regardées sur ${time(len)}. Au-dessus de 100 %, la vidéo est revue.`} />}
              {reel.skipRate === null && pct === null && <p className="reel-note">Instagram n&apos;a pas encore donné ces mesures pour ce Reel.</p>}
              <p className="reel-note">Instagram donne ces repères, pas la courbe seconde par seconde. Elle est dans l&apos;application, sous « Voir les statistiques ».</p>
            </>
          ) : detail === null ? <div className="reel-chart__wait" />
          : d?.retention ? (
            <>
              <CurveC percent x="t" y="pct" data={d.retention.map((p) => ({ t: label(p.at), pct: p.pct }))} />
              {drop && <p className="reel-note">Ta plus grosse chute : <b>{dec(drop.lost)} points</b> entre {label(drop.a)} et {label(drop.b)}. Regarde ce passage : coupe-le ou relance l&apos;attention juste avant.</p>}
            </>
          ) : <p className="reel-note">{d?.note || "Courbe indisponible pour le moment."}</p>}
      </section>}
      <section>
        <h3>Vues dans le temps</h3>
        {detail === null ? <div className="reel-chart__wait" /> : d && d.days.length > 1 ? <CurveC x="jour" y="vues" data={d.days.map((x) => ({ jour: x.day.slice(5).split("-").reverse().join("/"), vues: x.views }))} />
          : <p className="reel-note">{d ? "Le dashboard relève les vues chaque jour depuis aujourd'hui. La courbe s'affiche à partir de demain." : "Courbe indisponible pour le moment."}</p>}
      </section>
      <section>
        <h3>Réactions pour 1 000 vues, face à ta médiane</h3>
        {Object.values(reel.versus).some((v) => v !== null) ? Object.entries(reel.versus).map(([k, v]) => v !== null && (
          <div key={k} className="reel-vs"><span>{k}</span><span className="reel-vs__bar"><i className={v >= 1 ? "is-up" : undefined} style={{ width: `${Math.min(100, v * 33.33)}%` }} /></span><b>×{dec(v)}</b></div>
        )) : <p className="reel-note">Il faut au moins 3 {reel.carousel ? "carrousels" : "vidéos"} sur ce compte pour comparer.</p>}
        {Object.values(reel.versus).some((v) => v !== null) && <p className="reel-note">Le trait marque ta médiane (×1).</p>}
      </section>
      {mates.length > 1 && (
        <section>
          <h3>Sa place parmi tes {reel.carousel ? "carrousels" : "vidéos"}</h3>
          <div className="reel-rank">
            {mates.map((r) => <button key={r.id} type="button" onClick={() => open(r.id)} className={r.id === reel.id ? "is-on" : undefined} aria-label={`${shortOf(r)} : ${num(r.views)} vues`} title={`${shortOf(r)} · ${num(r.views)} vues`}><i style={{ height: `${Math.max(3, (r.views / max) * 100)}%` }} /></button>)}
          </div>
          <p className="reel-note">De la plus ancienne à la plus récente. Clique sur une barre pour l&apos;ouvrir.</p>
        </section>
      )}
    </div>
  );
}

/** Extrait le son d'une vidéo dans le navigateur : la vidéo elle-même ne quitte pas l'ordinateur. */
async function soundOf(file: File) {
  const ctx = new AudioContext();
  try {
    const src = await ctx.decodeAudioData(await file.arrayBuffer());
    const rate = 16000, len = Math.floor(Math.min(src.duration, 135) * rate);
    const off = new OfflineAudioContext(1, len, rate);
    const node = off.createBufferSource(); node.buffer = src; node.connect(off.destination); node.start();
    const pcm = (await off.startRendering()).getChannelData(0);
    const v = new DataView(new ArrayBuffer(44 + pcm.length * 2));
    const str = (o: number, t: string) => [...t].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
    str(0, "RIFF"); v.setUint32(4, 36 + pcm.length * 2, true); str(8, "WAVEfmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); str(36, "data"); v.setUint32(40, pcm.length * 2, true);
    pcm.forEach((x, i) => v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, x)) * 32767, true));
    return new Blob([v], { type: "audio/wav" });
  } finally { void ctx.close(); }
}

function Analyse({ reel, all, duration, detail, setDetail }: { reel: Reel; all: Reel[]; duration: number | null; detail: Loaded; setDetail: (d: FullDetail) => void }) {
  const [error, setError] = useState("");
  const [step, setStep] = useState("");
  const [text, setText] = useState("");
  const d = detail === "erreur" ? null : detail;
  const pct = reel.avgPct ?? (reel.avgWatch !== null && duration ? (reel.avgWatch / duration) * 100 : null);
  const clues = cluesOf({ ...reel, avgPct: pct, duration, usualDuration: median(all.filter((r) => r.group === reel.group && r.duration).map((r) => r.duration as number)) });
  const auto = reel.platform === "INSTAGRAM" && !reel.carousel;
  const run = async (label: string, job: () => Promise<void>) => { setError(""); setStep(label); try { await job(); } catch (e) { setError(e instanceof Error && e.message ? e.message : "Échec : réessaie."); } setStep(""); };
  const listen = (file: File) => run("J'écoute la vidéo…", async () => {
    const audio = await soundOf(file).catch(() => { throw new Error("Je n'arrive pas à lire le son de ce fichier. Essaie avec un MP4, ou colle ton texte."); });
    const r = await fetch(`/api/reels/${reel.id}/audio`, { method: "POST", headers: { "content-type": "audio/wav" }, body: audio });
    const b = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(b.error || "Écoute impossible : réessaie.");
    if (d) setDetail({ ...d, transcript: b.transcript });
  });
  const analyse = () => run(auto && d?.canListen && !d.transcript ? "J'écoute puis j'analyse…" : "J'analyse…", async () => {
    const r = await analyseVideo(reel.id);
    if (!r.analysis && d && r.transcript) setDetail({ ...d, transcript: r.transcript });
    if (!r.analysis) throw new Error(r.error || "Échec : réessaie.");
    if (d) setDetail({ ...d, analysis: r.analysis, transcript: r.transcript ?? d.transcript });
  });
  const a = d?.analysis;
  return (
    <div className="reel-curves">
      <section>
        <h3>Ce que disent les chiffres</h3>
        <ul className="reel-clues">{clues.map((c) => <li key={c.title} className={`is-${c.tone}`}><b>{c.title}</b>{c.text}</li>)}</ul>
      </section>
      {!reel.carousel && <section>
        <h3>Ce que tu dis dans la vidéo</h3>
        {!d ? <p className="reel-note">{detail === "erreur" ? "Chargement impossible : ferme et rouvre la vidéo." : "Chargement…"}</p>
          : d.transcript ? <details className="reel-text"><summary>Vidéo écoutée : voir le texte</summary><p>{d.transcript}</p><button type="button" className="btn-ghost btn-sm" onClick={() => run("Suppression…", async () => { await saveTranscript(reel.id, ""); setText(""); setDetail({ ...d, transcript: null }); })}>Remplacer ce texte</button></details>
          : (
            <>
              {!d.canListen && <p className="reel-note">Pour que j&apos;écoute tes vidéos, ajoute une clé Groq dans <a href="/reglages?tab=integrations">Réglages → Intégrations → IA</a>. En attendant, colle ton texte ci-dessous.</p>}
              {d.canListen && auto && <p className="reel-note">Clique sur « Pourquoi ce résultat ? » : l&apos;écoute se fait toute seule.</p>}
              {d.canListen && !auto && (
                <label className="btn-ghost reel-file"><Mic size={15} aria-hidden />Choisir la vidéo d&apos;origine
                  <input type="file" accept="video/*,audio/*" className="sr-only" disabled={!!step} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void listen(f); }} />
                </label>
              )}
              {d.canListen && !auto && <p className="reel-note">{PLATFORM_LABEL[reel.platform]} ne donne pas le fichier. Je garde seulement le son, 2 min 15 au maximum.</p>}
              <label className="label mt-3" htmlFor={`t-${reel.id}`}>Ou colle ton texte</label>
              <textarea id={`t-${reel.id}`} className="input" rows={3} value={text} onChange={(e) => setText(e.target.value)} />
              {text.trim() && <button type="button" className="btn-ghost btn-sm mt-2" disabled={!!step} onClick={() => run("Enregistrement…", async () => { await saveTranscript(reel.id, text); setDetail({ ...d, transcript: text.trim() }); })}>Enregistrer le texte</button>}
            </>
          )}
      </section>}
      <section>
        <h3>L&apos;avis de Claude</h3>
        <button type="button" className="btn reel-wide" disabled={!!step || !d} onClick={analyse}><Sparkles size={15} aria-hidden />{step || (a ? "Refaire l'analyse" : "Pourquoi ce résultat ?")}</button>
        {error && <p className="reel-error" role="alert">{error}</p>}
        {a && (
          <div className="reel-review">
            <p>{a.summary}</p>
            {!a.heard && !reel.carousel && <p className="reel-note">Analyse faite sans écouter la vidéo : elle se base sur les chiffres, la description et la couverture.</p>}
            <ol>{a.reasons.map((r, i) => <li key={i}><b>{r.title}</b><p>{r.proof}</p><p><em>À faire :</em> {r.fix}</p></li>)}</ol>
            <h4>{reel.carousel ? "Le titre de ta couverture" : "Ta première phrase"}</h4>
            <p className="reel-note">Aujourd&apos;hui : {a.hook.now}</p>
            <ul>{a.hook.better.map((h, i) => <li key={i}><b>{h}</b><AddIdea postId={reel.id} title={`Variante · ${h}`} body={`Refaire « ${shortOf(reel)} » avec ${reel.carousel ? "ce titre en couverture" : "cette première phrase"}.\n${reel.url || ""}\n\nÀ couper ou avancer : ${a.cut}`} /></li>)}</ul>
            <h4>À couper ou avancer</h4><p>{a.cut}</p>
            <h4>Ta prochaine action</h4><p><b>{a.next}</b></p>
          </div>
        )}
      </section>
    </div>
  );
}

function AddIdea({ postId, title, body }: { postId: string; title: string; body: string }) {
  const [state, setState] = useState<"" | "ok" | "erreur">("");
  const [busy, start] = useTransition();
  return (
    <button type="button" className="btn-ghost btn-sm" disabled={busy || state === "ok"} onClick={() => start(async () => { try { const r = await addVariant(postId, title, body); setState("ok" in r ? "ok" : "erreur"); } catch { setState("erreur"); } })}>
      {state === "ok" ? <><Check size={14} aria-hidden />Dans tes idées</> : <><Plus size={14} aria-hidden />{busy ? "Ajout…" : state === "erreur" ? "Échec, réessayer" : "Ajouter à mes idées"}</>}
    </button>
  );
}

function Variants({ reel, saved, save }: { reel: Reel; saved?: Variant[]; save: (v: Variant[]) => void }) {
  const [error, setError] = useState("");
  const [busy, start] = useTransition();
  const name = shortOf(reel);
  const source = `Variante de : ${name}${reel.url ? `\n${reel.url}` : ""}\n${num(reel.views)} vues${reel.vsMedian ? `, ×${dec(reel.vsMedian)} face à la médiane` : ""}`;
  return (
    <div className="reel-variants">
      {reel.verdict ? <p className={cn("reel-verdict", `is-${reel.verdict}`)}><b>{VERDICT_LABEL[reel.verdict]}</b>{ADVICE[reel.verdict]}</p>
        : <p className="reel-verdict"><b>Pas encore de verdict</b>Il faut au moins 3 {reel.carousel ? "carrousels" : "vidéos"} sur ce compte pour savoir si {reel.carousel ? "celui-ci" : "celle-ci"} sort du lot.</p>}
      <button type="button" className="btn" disabled={busy} onClick={() => start(async () => { setError(""); try { const r = await writeVariants(reel.id); if (r.variants) save(r.variants); else setError(r.error || "Échec : réessaie."); } catch { setError("La demande a échoué ou a pris trop de temps : réessaie."); } })}>
        <Sparkles size={15} aria-hidden />{busy ? "Claude écrit…" : saved ? "Réécrire 5 variantes" : "Écrire 5 variantes avec Claude"}
      </button>
      {error && <p className="reel-error" role="alert">{error}</p>}
      <ol>
        {saved ? saved.map((v, i) => (
          <li key={i}>
            <span className="reel-variants__tag">{v.change}</span>
            <b>{v.hook}</b><p className="whitespace-pre-line">{v.script}</p>
            <p><em>À montrer :</em> {v.show}</p><p><em>Fin :</em> {v.end}</p>
            <AddIdea postId={reel.id} title={`Variante · ${v.hook}`} body={`${source}\nCe qui change : ${v.change}\n\n${v.script}\n\nÀ montrer : ${v.show}\nFin : ${v.end}`} />
          </li>
        )) : (reel.carousel ? PLAN_CARROUSEL : PLAN_VARIANTES).map((v) => (
          <li key={v.change}>
            <span className="reel-variants__tag">{v.change}</span><p>{v.what}</p>
            <AddIdea postId={reel.id} title={`Variante · ${v.change} · ${name}`} body={`${source}\n\nCe qui change : ${v.change}\n${v.what}\nLe reste ne bouge pas.`} />
          </li>
        ))}
      </ol>
    </div>
  );
}

/** Les onglets d'une vidéo. Les données sont chargées une seule fois par vidéo. */
function Panel({ reel, all, duration, tab, open, saved, save }: { reel: Reel; all: Reel[]; duration: number | null; tab: Tab; open: (id: string) => void; saved?: Variant[]; save: (v: Variant[]) => void }) {
  const [detail, setDetail] = useState<Loaded>(null);
  useEffect(() => {
    const stop = new AbortController();
    fetch(`/api/reels/${reel.id}/detail`, { signal: stop.signal }).then((r) => (r.ok ? r.json() : Promise.reject())).then(setDetail).catch(() => { if (!stop.signal.aborted) setDetail("erreur"); });
    return () => stop.abort();
  }, [reel.id]);
  if (tab === "courbes") return <Curves reel={reel} all={all} duration={duration} detail={detail} open={open} />;
  if (tab === "analyse") return <Analyse reel={reel} all={all} duration={duration} detail={detail} setDetail={setDetail} />;
  if (tab === "variantes") return <Variants reel={reel} saved={saved} save={save} />;
  return <Stats reel={reel} duration={duration} />;
}

function Tile({ r, onOpen }: { r: Reel; onOpen: (tab: Tab) => void }) {
  return (
    <article className="card reel">
      <button type="button" className={cn("reel__cover", r.long && "reel__cover--wide", r.carousel && "reel__cover--carousel")} onClick={() => onOpen("stats")} aria-label={`Voir ${r.carousel ? "le carrousel" : "la vidéo"} : ${shortOf(r).slice(0, 80)}`}>
        <Cover reel={r} />
        <span className="reel__net">{netOf(r)}</span>
        {r.vsMedian !== null && r.vsMedian >= 3 && <span className="reel__top" title="Par rapport à la médiane de ce compte">×{dec(r.vsMedian)}</span>}
        <span className={cn("reel__play", r.carousel && "reel__play--carousel")}>{r.carousel ? <Images size={20} aria-hidden /> : <Play size={20} fill="currentColor" aria-hidden />}</span>
        <span className="reel__views"><Eye size={15} aria-hidden />{compact.format(r.views)} vues</span>
      </button>
      <div className="reel__body">
        <p className="reel__caption">{r.caption || "Sans texte"}</p>
        <p className="reel__date">@{r.handle} · {r.date}</p>
        <ul className="reel__stats">
          <li title="Likes"><Heart size={14} aria-hidden /><span className="sr-only">Likes </span>{compact.format(r.likes)}</li>
          <li title="Commentaires"><MessageCircle size={14} aria-hidden /><span className="sr-only">Commentaires </span>{compact.format(r.comments)}</li>
          <li title={r.shares === null ? "Connecte ta chaîne pour voir les partages" : "Partages"}><Send size={14} aria-hidden /><span className="sr-only">Partages </span>{r.shares === null ? "—" : compact.format(r.shares)}</li>
          {r.saves !== null && <li title="Enregistrements"><Bookmark size={14} aria-hidden /><span className="sr-only">Enregistrements </span>{compact.format(r.saves)}</li>}
        </ul>
        <dl className="reel__more">
          <div><dt>Engagement</dt><dd>{dec(r.engagement)} %</dd></div>
          {r.avgWatch !== null ? <div><dt>Vue en moyenne</dt><dd>{time(r.avgWatch)}</dd></div> : r.duration !== null && <div><dt>Durée</dt><dd>{time(r.duration)}</dd></div>}
        </dl>
        <button type="button" className={cn("reel__advice", r.verdict && `is-${r.verdict}`)} onClick={() => onOpen(r.verdict === "gagnante" || r.verdict === "engage" ? "variantes" : "analyse")}>{r.verdict === "faible" ? "Pourquoi ça n'a pas marché" : r.verdict === "normale" || !r.verdict ? "Voir l'analyse" : VERDICT_LABEL[r.verdict]}<ChevronRight size={14} aria-hidden /></button>
      </div>
    </article>
  );
}

export function Reels({ reels, all, filters, start }: { start?: string; reels: Reel[]; all: Reel[]; filters?: React.ReactNode }) {
  const [openId, setOpenId] = useState<string | null>(start ?? null);
  const [tab, setTab] = useState<Tab>("stats");
  const [lengths, setLengths] = useState<Record<string, number>>({});
  const [written, setWritten] = useState<Record<string, Variant[]>>({});
  const dialog = useRef<HTMLDialogElement>(null);
  const reel = all.find((r) => r.id === openId) || null;
  // une vidéo ouverte depuis « À décliner » peut être hors des filtres : on parcourt alors toute la liste
  const list = reels.some((r) => r.id === openId) ? reels : all;
  const index = list.findIndex((r) => r.id === openId);
  const shown = !!reel;
  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (shown && !d.open) d.showModal();
    if (!shown && d.open) d.close();
  }, [shown]);
  const go = (step: number) => { const n = list[index + step]; if (n) setOpenId(n.id); };
  // arrivé par un lien direct : une fois fermée, la vidéo ne se rouvre pas au rechargement
  const closed = () => { setOpenId(null); if (location.search.includes("video=")) { const u = new URL(location.href); u.searchParams.delete("video"); history.replaceState(null, "", u); } };
  const open = (id: string, t: Tab) => { setTab(t); setOpenId(id); };
  const best = [...all.filter((r) => r.verdict === "gagnante"), ...all.filter((r) => r.verdict === "engage")].sort((a, b) => (a.verdict === b.verdict ? (b.vsMedian ?? 0) - (a.vsMedian ?? 0) : a.verdict === "gagnante" ? -1 : 1)).slice(0, 3);
  const tall = reels.filter((r) => !r.long), wide = reels.filter((r) => r.long);
  const duration = reel ? reel.duration ?? lengths[reel.id] ?? null : null;

  return (
    <>
      {best.length > 0 && (
        <section className="card mt-4">
          <div className="card__head"><h2 className="card__title">Ce qui marche : fais-en des variantes</h2></div>
          <div className="reel-best">
            {best.map((r) => (
              <div key={r.id} className="reel-best__item">
                <button type="button" className="reel-best__cover" onClick={() => open(r.id, "stats")} aria-label={`Voir la vidéo : ${shortOf(r)}`}><Cover reel={r} /></button>
                <div>
                  <p className="reel-best__title">{shortOf(r)}</p>
                  <p className="reel__date">{netOf(r)} · {num(r.views)} vues{r.vsMedian ? ` · ×${dec(r.vsMedian)}` : ""}</p>
                  <p className="reel-best__why">{r.verdict === "gagnante" ? "Dépasse 3 fois ta médiane." : `Engage plus que d'habitude (${dec(r.engagement)} %).`}</p>
                  <button type="button" className="btn btn-sm" onClick={() => open(r.id, "variantes")}>Voir les variantes</button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
      {filters}
      {tall.length > 0 && <div className="reels">{tall.map((r) => <Tile key={r.id} r={r} onOpen={(t) => open(r.id, t)} />)}</div>}
      {wide.length > 0 && <><h2 className="reels-title">Vidéos YouTube</h2><div className="reels reels--wide">{wide.map((r) => <Tile key={r.id} r={r} onOpen={(t) => open(r.id, t)} />)}</div></>}

      <dialog ref={dialog} className="reel-dialog" aria-label="Lecture du contenu" onClose={closed}
        onClick={(e) => { if (e.target === e.currentTarget) setOpenId(null); }}
        onKeyDown={(e) => { if (["VIDEO", "TEXTAREA", "INPUT"].includes((e.target as HTMLElement).tagName)) return; if (e.key === "ArrowRight") go(1); if (e.key === "ArrowLeft") go(-1); }}>
        {reel && (
          <div className={cn("reel-view", reel.long && "reel-view--wide")}>
            <button type="button" className="reel-close" onClick={() => setOpenId(null)} aria-label="Fermer"><X size={20} /></button>
            <div className={cn("phone", reel.long && "phone--wide")}><div className="phone__screen"><Player key={reel.id} reel={reel} onDuration={(s) => setLengths((l) => ({ ...l, [reel.id]: s }))} /></div></div>
            <div className="reel-info">
              <div className="reel-info__bar">
                <span>{index + 1} sur {list.length}</span>
                <button type="button" className="ibtn" onClick={() => go(-1)} disabled={index <= 0} aria-label="Contenu précédent"><ChevronLeft size={18} /></button>
                <button type="button" className="ibtn" onClick={() => go(1)} disabled={index === list.length - 1} aria-label="Contenu suivant"><ChevronRight size={18} /></button>
                <button type="button" className="ibtn" onClick={() => setOpenId(null)} aria-label="Fermer"><X size={18} /></button>
              </div>
              <p className="reel-info__views">{num(reel.views)} <small>vues{reel.vsMedian !== null && ` · ×${dec(reel.vsMedian)}`}</small></p>
              <p className="reel__date">{netOf(reel)} · @{reel.handle} · {reel.date}</p>
              <div className="seg reel-tabs" role="group" aria-label="Détail du contenu">
                {([["stats", "Chiffres"], ["courbes", "Graphiques"], ["analyse", "Analyse"], ["variantes", "Variantes"]] as [Tab, string][]).map(([k, l]) => <button key={k} type="button" className={cn("seg__btn", tab === k && "is-on")} aria-pressed={tab === k} onClick={() => setTab(k)}>{l}</button>)}
              </div>
              <Panel key={reel.id} reel={reel} all={all} duration={duration} tab={tab} open={setOpenId} saved={written[reel.id]} save={(v) => setWritten((w) => ({ ...w, [reel.id]: v }))} />
              {reel.url && <a href={reel.url} target="_blank" rel="noreferrer" className={cn("btn-ghost", "reel-info__link")}><ExternalLink size={15} aria-hidden />Ouvrir sur {PLATFORM_LABEL[reel.platform]}</a>}
            </div>
          </div>
        )}
      </dialog>
    </>
  );
}
