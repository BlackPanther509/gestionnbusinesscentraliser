"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Bell, BellRing, Smartphone } from "lucide-react";

type N = { id: string; kind: string; title: string; body: string; href: string | null; readAt: string | null; createdAt: string };
const ICON: Record<string, string> = { LEAD: "🎯", MESSAGE: "💬", PAYMENT: "💰", RDV: "📅", ALERT: "⚠️", ASSISTANT: "🤖" };

function ago(iso: string) {
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  return m < 1 ? "à l'instant" : m < 60 ? `il y a ${m} min` : m < 1440 ? `il y a ${Math.floor(m / 60)} h` : new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
}
const b64 = (s: string) => { const p = "=".repeat((4 - (s.length % 4)) % 4); const raw = atob((s + p).replace(/-/g, "+").replace(/_/g, "/")); return Uint8Array.from(raw, (c) => c.charCodeAt(0)); };

/** Cloche : notifications en direct (nouveaux prospects, messages, paiements) + activation des notifications sur le téléphone. */
export function NotificationBell() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<N[]>([]);
  const [unread, setUnread] = useState(0);
  const [push, setPush] = useState<"unknown" | "on" | "off" | "unsupported" | "ios-install" | "denied">("unknown");
  const [busy, setBusy] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const last = useRef<string | null>(null);

  const load = async () => {
    try {
      const r = await fetch("/api/notifications", { cache: "no-store" });
      if (!r.ok) return;
      const j = (await r.json()) as { items: N[]; unread: number };
      setItems(j.items); setUnread(j.unread);
      // un nouveau prospect est arrivé : la page se met à jour toute seule
      if (last.current && j.items[0] && j.items[0].id !== last.current) router.refresh();
      last.current = j.items[0]?.id ?? null;
    } catch { /* hors ligne */ }
  };

  useEffect(() => {
    const first = setTimeout(load, 0);
    const id = setInterval(() => { if (!document.hidden) load(); }, 15000);
    // état des notifications push sur cet appareil
    const t = setTimeout(async () => {
      const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
      const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone;
      if (!("serviceWorker" in navigator) || !("PushManager" in window)) { setPush(ios && !standalone ? "ios-install" : "unsupported"); return; }
      if (Notification.permission === "denied") { setPush("denied"); return; }
      const reg = await navigator.serviceWorker.register("/sw.js");
      setPush((await reg.pushManager.getSubscription()) ? "on" : "off");
    }, 0);
    const close = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", close);
    return () => { clearTimeout(first); clearInterval(id); clearTimeout(t); document.removeEventListener("mousedown", close); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const enablePush = async () => {
    setBusy(true);
    try {
      const perm = await Notification.requestPermission();
      if (perm !== "granted") { setPush("denied"); return; }
      const reg = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;
      const { publicKey } = (await (await fetch("/api/push")).json()) as { publicKey: string };
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(publicKey) });
      const r = await fetch("/api/push", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ subscription: sub.toJSON(), device: navigator.userAgent }) });
      setPush(r.ok ? "on" : "off");
    } catch { setPush("off"); } finally { setBusy(false); }
  };

  const readAll = async () => { await fetch("/api/notifications", { method: "POST", body: "{}" }); setUnread(0); setItems((x) => x.map((n) => ({ ...n, readAt: n.readAt || new Date().toISOString() }))); };
  const openItem = async (n: N) => {
    setOpen(false);
    if (!n.readAt) { fetch("/api/notifications", { method: "POST", body: JSON.stringify({ id: n.id }) }); setUnread((u) => Math.max(0, u - 1)); }
    if (n.href) router.push(n.href);
  };

  return (
    <div ref={box} className="relative">
      <button type="button" onClick={() => { setOpen((o) => !o); if (!open) load(); }} className="ibtn ibtn--glass relative" aria-label={`${unread} notification(s) non lue(s)`} aria-expanded={open}>
        {unread > 0 ? <BellRing size={18} aria-hidden="true" /> : <Bell size={18} aria-hidden="true" />}
        {unread > 0 && <span className="absolute -right-1 -top-1 grid h-[18px] min-w-[18px] place-items-center rounded-full px-1 text-[10.5px] font-bold" style={{ background: "var(--tomato)", color: "#fff" }}>{unread > 9 ? "9+" : unread}</span>}
      </button>
      {open && (
        <div className="absolute right-0 z-50 mt-2 w-[min(92vw,380px)] overflow-hidden rounded-[20px] border border-zinc-200 shadow-[var(--shadow-pop)]" style={{ background: "var(--float)" }}>
          <div className="flex items-center justify-between border-b border-zinc-200 px-4 py-3">
            <b className="text-[14px]">Notifications</b>
            {unread > 0 && <button type="button" onClick={readAll} className="text-[12px] font-semibold text-muted hover:underline">Tout marquer comme lu</button>}
          </div>
          {push !== "on" && push !== "unknown" && (
            <div className="border-b border-zinc-200 px-4 py-3 text-[12.5px]">
              {push === "off" && <button type="button" disabled={busy} onClick={enablePush} className="btn btn-sm inline-flex w-full items-center justify-center gap-2"><Smartphone size={15} /> {busy ? "Activation…" : "Recevoir les notifications sur cet appareil"}</button>}
              {push === "ios-install" && <p className="text-muted">📱 Sur iPhone : touche <b>Partager</b> → <b>Sur l&apos;écran d&apos;accueil</b>, ouvre Tenacity depuis l&apos;icône, puis reviens ici pour activer les notifications.</p>}
              {push === "denied" && <p className="text-muted">Notifications bloquées : autorise-les dans Réglages iPhone → Notifications → Tenacity (ou dans les réglages du navigateur).</p>}
              {push === "unsupported" && <p className="text-muted">Ce navigateur ne gère pas les notifications push.</p>}
            </div>
          )}
          <ul className="max-h-[60vh] overflow-y-auto">
            {items.length ? items.map((n) => (
              <li key={n.id}>
                <button type="button" onClick={() => openItem(n)} className="flex w-full items-start gap-3 px-4 py-3 text-left hover:bg-zinc-50" style={!n.readAt ? { background: "color-mix(in srgb, var(--pine) 7%, transparent)" } : undefined}>
                  <span className="text-[16px] leading-5">{ICON[n.kind] || "🔔"}</span>
                  <span className="min-w-0 flex-1">
                    <span className={`block text-[13.5px] ${n.readAt ? "" : "font-semibold"}`}>{n.title}</span>
                    {n.body && <span className="block truncate text-[12px] text-muted">{n.body}</span>}
                    <span className="text-[11px] text-muted">{ago(n.createdAt)}</span>
                  </span>
                  {!n.readAt && <i className="mt-1.5 h-2 w-2 shrink-0 rounded-full" style={{ background: "var(--pine)" }} aria-hidden="true" />}
                </button>
              </li>
            )) : <li className="px-4 py-8 text-center text-[13px] text-muted">Aucune notification pour l&apos;instant.</li>}
          </ul>
        </div>
      )}
    </div>
  );
}
