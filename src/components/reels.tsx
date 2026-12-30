"use client";
/* eslint-disable @next/next/no-img-element -- couvertures servies par /api/reels, déjà à la bonne taille */
import { useEffect, useRef, useState } from "react";
import { Bookmark, ChevronLeft, ChevronRight, ExternalLink, Eye, Heart, MessageCircle, Play, Send, X } from "lucide-react";
import { cn, num, PLATFORM_LABEL } from "@/lib/utils";

export type Reel = {
  id: string; platform: "INSTAGRAM" | "TIKTOK"; handle: string; externalId: string; url: string | null; caption: string; date: string;
  views: number; likes: number; comments: number; shares: number; saves: number | null; reach: number | null; avgWatch: number | null;
  totalWatch: number | null; duration: number | null; leads: number; engagement: number; vsMedian: number | null;
};

const compact = new Intl.NumberFormat("fr-FR", { notation: "compact", maximumFractionDigits: 1 });
const dec = (n: number) => n.toLocaleString("fr-FR", { maximumFractionDigits: 1 });
const time = (s: number | null) => {
  if (s === null) return null;
  if (s < 60) return `${dec(s)} s`;
  if (s < 3600) return `${Math.floor(s / 60)} min ${String(Math.round(s % 60)).padStart(2, "0")}`;
  return `${Math.floor(s / 3600)} h ${String(Math.floor((s % 3600) / 60)).padStart(2, "0")}`;
};

function Cover({ reel, className }: { reel: Reel; className?: string }) {
  const [ok, setOk] = useState(true);
  if (!ok) return <span className="reel__nocover">{reel.caption || "Couverture indisponible"}</span>;
  return <img src={`/api/reels/${reel.id}/cover`} alt="" loading="lazy" decoding="async" className={className} onError={() => setOk(false)} />;
}

/** Instagram : le fichier vidéo quand Meta le donne, sinon le lecteur intégré. TikTok : son lecteur officiel. */
function Player({ reel }: { reel: Reel }) {
  const [embed, setEmbed] = useState(false);
  if (reel.platform === "INSTAGRAM" && !embed)
    return <video src={`/api/reels/${reel.id}/video`} poster={`/api/reels/${reel.id}/cover`} controls autoPlay loop playsInline onError={() => setEmbed(true)} />;
  const src = reel.platform === "TIKTOK"
    ? `https://www.tiktok.com/player/v1/${reel.externalId}?autoplay=1&loop=1&rel=0&description=0&music_info=0`
    : reel.url?.startsWith("https://www.instagram.com/") ? `${reel.url.split("?")[0].replace(/\/$/, "")}/embed/` : null;
  if (!src) return <span className="reel__nocover">Lecture impossible ici : ouvre la vidéo sur {PLATFORM_LABEL[reel.platform]}.</span>;
  return <iframe src={src} title={`Vidéo ${PLATFORM_LABEL[reel.platform]}`} allow="autoplay; fullscreen; encrypted-media" allowFullScreen />;
}

function Row({ label, value }: { label: string; value: string | null }) {
  return <div className="reel-row"><dt>{label}</dt><dd className={value === null ? "is-off" : undefined}>{value ?? "non fourni"}</dd></div>;
}

export function Reels({ reels }: { reels: Reel[] }) {
  const [openId, setOpenId] = useState<string | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const index = reels.findIndex((r) => r.id === openId);
  const reel = index < 0 ? null : reels[index];
  const shown = !!reel;
  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (shown && !d.open) d.showModal();
    if (!shown && d.open) d.close();
  }, [shown]);
  const go = (step: number) => { const n = reels[index + step]; if (n) setOpenId(n.id); };

  return (
    <>
      <div className="reels">
        {reels.map((r) => (
          <article key={r.id} className="card reel">
            <button type="button" className="reel__cover" onClick={() => setOpenId(r.id)} aria-label={`Voir la vidéo : ${r.caption.slice(0, 80) || r.date}`}>
              <Cover reel={r} />
              <span className="reel__net">{PLATFORM_LABEL[r.platform]}</span>
              {r.vsMedian !== null && r.vsMedian >= 3 && <span className="reel__top" title="Par rapport à la médiane de ce compte">×{dec(r.vsMedian)}</span>}
              <span className="reel__play"><Play size={20} fill="currentColor" aria-hidden /></span>
              <span className="reel__views"><Eye size={15} aria-hidden />{compact.format(r.views)} vues</span>
            </button>
            <div className="reel__body">
              <p className="reel__caption">{r.caption || "Sans texte"}</p>
              <p className="reel__date">@{r.handle} · {r.date}</p>
              <ul className="reel__stats">
                <li title="Likes"><Heart size={14} aria-hidden /><span className="sr-only">Likes </span>{compact.format(r.likes)}</li>
                <li title="Commentaires"><MessageCircle size={14} aria-hidden /><span className="sr-only">Commentaires </span>{compact.format(r.comments)}</li>
                <li title="Partages"><Send size={14} aria-hidden /><span className="sr-only">Partages </span>{compact.format(r.shares)}</li>
                <li title={r.saves === null ? "TikTok ne donne pas les enregistrements" : "Enregistrements"}><Bookmark size={14} aria-hidden /><span className="sr-only">Enregistrements </span>{r.saves === null ? "—" : compact.format(r.saves)}</li>
              </ul>
              <dl className="reel__more">
                <div><dt>Engagement</dt><dd>{dec(r.engagement)} %</dd></div>
                {r.avgWatch !== null ? <div><dt>Vue en moyenne</dt><dd>{time(r.avgWatch)}</dd></div> : r.duration !== null && <div><dt>Durée</dt><dd>{time(r.duration)}</dd></div>}
              </dl>
            </div>
          </article>
        ))}
      </div>

      <dialog ref={dialog} className="reel-dialog" aria-label="Lecture de la vidéo" onClose={() => setOpenId(null)}
        onClick={(e) => { if (e.target === e.currentTarget) setOpenId(null); }}
        onKeyDown={(e) => { if ((e.target as HTMLElement).tagName === "VIDEO") return; if (e.key === "ArrowRight") go(1); if (e.key === "ArrowLeft") go(-1); }}>
        {reel && (
          <div className="reel-view">
            <button type="button" className="reel-close" onClick={() => setOpenId(null)} aria-label="Fermer"><X size={20} /></button>
            <div className="phone"><div className="phone__screen"><Player key={reel.id} reel={reel} /></div></div>
            <div className="reel-info">
              <div className="reel-info__bar">
                <span>{index + 1} sur {reels.length}</span>
                <button type="button" className="ibtn" onClick={() => go(-1)} disabled={index === 0} aria-label="Vidéo précédente"><ChevronLeft size={18} /></button>
                <button type="button" className="ibtn" onClick={() => go(1)} disabled={index === reels.length - 1} aria-label="Vidéo suivante"><ChevronRight size={18} /></button>
                <button type="button" className="ibtn" onClick={() => setOpenId(null)} aria-label="Fermer"><X size={18} /></button>
              </div>
              <p className="reel-info__views">{num(reel.views)} <small>vues</small></p>
              <p className="reel__date">{PLATFORM_LABEL[reel.platform]} · @{reel.handle} · {reel.date}</p>
              <dl className="reel-rows">
                <Row label="Likes" value={num(reel.likes)} />
                <Row label="Commentaires" value={num(reel.comments)} />
                <Row label="Partages" value={num(reel.shares)} />
                <Row label="Enregistrements" value={reel.saves === null ? null : num(reel.saves)} />
                <Row label="Taux d'engagement" value={`${dec(reel.engagement)} %`} />
                <Row label="Comptes touchés" value={reel.reach === null ? null : num(reel.reach)} />
                <Row label="Visionnage moyen" value={time(reel.avgWatch)} />
                <Row label="Visionnage total" value={time(reel.totalWatch)} />
                {reel.duration !== null && <Row label="Durée de la vidéo" value={time(reel.duration)} />}
                <Row label="Face à ta vidéo médiane" value={reel.vsMedian === null ? null : `×${dec(reel.vsMedian)}`} />
                <Row label="Leads rattachés" value={num(reel.leads)} />
              </dl>
              {reel.caption && <p className="reel-info__caption">{reel.caption}</p>}
              {reel.url && <a href={reel.url} target="_blank" rel="noreferrer" className={cn("btn-ghost", "reel-info__link")}><ExternalLink size={15} aria-hidden />Ouvrir sur {PLATFORM_LABEL[reel.platform]}</a>}
            </div>
          </div>
        )}
      </dialog>
    </>
  );
}
