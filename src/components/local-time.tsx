"use client";
import { useSyncExternalStore } from "react";

const none = () => () => {};
/** Date et heure dans le fuseau de la personne qui regarde (Jakarta, Paris…), pas celui du serveur. */
export function LocalTime({ date }: { date: string | Date | null | undefined }) {
  const client = useSyncExternalStore(none, () => true, () => false);
  if (!date) return <>—</>;
  return <>{client ? new Date(date).toLocaleString("fr-FR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }) : "…"}</>;
}
