"use client";
import { useEffect, useRef, useTransition } from "react";
import { useRouter } from "next/navigation";

/**
 * Glisser-déposer pour les tableaux en colonnes (souris et doigt).
 * Les colonnes portent data-drop="<valeur>" (+ un conteneur data-drop-list facultatif),
 * les cartes data-drag="<id>". Au lâcher, `move(id, valeur)` est appelé côté serveur ;
 * la carte est déplacée tout de suite à l'écran, puis la page se met à jour.
 * Sur téléphone : appui long (¼ s) sur la carte pour la prendre, le défilement reste libre sinon.
 */
export function DragBoard({ move, children, className }: { move: (id: string, to: string) => Promise<unknown>; children: React.ReactNode; className?: string }) {
  const root = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const [, start] = useTransition();

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    let card: HTMLElement | null = null, ghost: HTMLElement | null = null, over: HTMLElement | null = null;
    let sx = 0, sy = 0, dx = 0, dy = 0, dragging = false, pointerId = -1, timer: ReturnType<typeof setTimeout> | null = null, raf = 0, lastX = 0;
    const scroller = el.querySelector<HTMLElement>("[data-board-scroll]") || el;

    const interactive = (t: EventTarget | null) => !!(t as HTMLElement)?.closest?.("a,button,select,input,textarea,label,[data-no-drag]");
    const columnAt = (x: number, y: number) => {
      if (ghost) ghost.style.display = "none";
      const c = (document.elementFromPoint(x, y) as HTMLElement | null)?.closest<HTMLElement>("[data-drop]") || null;
      if (ghost) ghost.style.display = "";
      return c && el.contains(c) ? c : null;
    };
    const begin = () => {
      if (!card) return;
      dragging = true;
      const r = card.getBoundingClientRect();
      dx = sx - r.left; dy = sy - r.top;
      ghost = card.cloneNode(true) as HTMLElement;
      Object.assign(ghost.style, { position: "fixed", left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, zIndex: "80", pointerEvents: "none", transform: "rotate(2deg) scale(1.02)", boxShadow: "var(--shadow-pop)", opacity: "0.96", transition: "none" });
      document.body.appendChild(ghost);
      card.style.opacity = "0.35";
      document.body.style.userSelect = "none";
      navigator.vibrate?.(12);
    };
    const autoScroll = () => {
      if (!dragging) return;
      const r = scroller.getBoundingClientRect();
      const edge = 70;
      if (lastX < r.left + edge) scroller.scrollLeft -= 14; else if (lastX > r.right - edge) scroller.scrollLeft += 14;
      raf = requestAnimationFrame(autoScroll);
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerId !== pointerId || !card) return;
      lastX = e.clientX;
      if (!dragging) {
        if (e.pointerType === "mouse" && Math.hypot(e.clientX - sx, e.clientY - sy) > 6) { begin(); raf = requestAnimationFrame(autoScroll); }
        else if (e.pointerType !== "mouse" && Math.hypot(e.clientX - sx, e.clientY - sy) > 10) { cancel(); }
        return;
      }
      e.preventDefault();
      if (ghost) { ghost.style.left = `${e.clientX - dx}px`; ghost.style.top = `${e.clientY - dy}px`; }
      const c = columnAt(e.clientX, e.clientY);
      if (c !== over) { over?.removeAttribute("data-over"); c?.setAttribute("data-over", ""); over = c; }
    };
    const cancel = () => {
      if (timer) clearTimeout(timer);
      timer = null;
      cancelAnimationFrame(raf);
      ghost?.remove(); ghost = null;
      if (card) card.style.opacity = "";
      over?.removeAttribute("data-over"); over = null;
      document.body.style.userSelect = "";
      card = null; dragging = false; pointerId = -1;
    };
    const onUp = (e: PointerEvent) => {
      if (e.pointerId !== pointerId) return;
      const c = dragging ? columnAt(e.clientX, e.clientY) : null;
      const moved = card;
      const id = moved?.dataset.drag;
      const from = moved?.closest<HTMLElement>("[data-drop]")?.dataset.drop;
      const to = c?.dataset.drop;
      cancel();
      if (moved && id && to && to !== from) {
        // on ne déplace jamais la carte soi-même (React gère la page) : elle est grisée
        // le temps de l'enregistrement, puis réaffichée dans la bonne colonne
        moved.style.opacity = "0.45";
        moved.style.pointerEvents = "none";
        start(async () => {
          try { await move(id, to); }
          catch { moved.style.opacity = ""; moved.style.pointerEvents = ""; }
          router.refresh();
        });
      }
    };
    const onDown = (e: PointerEvent) => {
      if (e.button !== 0 || interactive(e.target)) return;
      const c = (e.target as HTMLElement).closest<HTMLElement>("[data-drag]");
      if (!c || !el.contains(c)) return;
      card = c; pointerId = e.pointerId; sx = e.clientX; sy = e.clientY; lastX = sx;
      if (e.pointerType !== "mouse") timer = setTimeout(() => { if (card) { begin(); raf = requestAnimationFrame(autoScroll); } }, 250);
    };
    // pendant un glisser au doigt, la page ne doit pas défiler
    const onTouchMove = (e: TouchEvent) => { if (dragging) e.preventDefault(); };
    const onClick = (e: MouseEvent) => { if (dragging) { e.preventDefault(); e.stopPropagation(); } };

    el.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove, { passive: false });
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", cancel);
    el.addEventListener("touchmove", onTouchMove, { passive: false });
    el.addEventListener("click", onClick, true);
    el.addEventListener("contextmenu", (e) => { if (timer || dragging) e.preventDefault(); });
    return () => {
      el.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", cancel);
      el.removeEventListener("touchmove", onTouchMove);
      el.removeEventListener("click", onClick, true);
      cancel();
    };
  }, [move, router]);

  return <div ref={root} className={className} data-board="">{children}</div>;
}
