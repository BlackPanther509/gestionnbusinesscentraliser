"use client";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Temps réel : les données de la page se rechargent toutes les 30 s quand l'onglet est visible
 *  (pas pendant une saisie, pour ne jamais gêner l'utilisateur). */
export function LiveRefresh({ every = 30000 }: { every?: number }) {
  const router = useRouter();
  useEffect(() => {
    const tick = () => {
      if (document.visibilityState !== "visible") return;
      const a = document.activeElement;
      if (a && ["INPUT", "TEXTAREA", "SELECT"].includes(a.tagName)) return;
      router.refresh();
    };
    const id = setInterval(tick, every);
    const onVis = () => document.visibilityState === "visible" && tick();
    document.addEventListener("visibilitychange", onVis);
    return () => { clearInterval(id); document.removeEventListener("visibilitychange", onVis); };
  }, [router, every]);
  return null;
}
