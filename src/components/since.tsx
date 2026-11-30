"use client";
import { useEffect, useState } from "react";
import { fmtDuration } from "@/lib/duration";

/** Minuteur en direct (mis à jour chaque minute). `warnAfterH` le fait passer en alerte. */
export function Since({ date, until, prefix = "", warnAfterH, className }: { date: string | Date; until?: string | Date | null; prefix?: string; warnAfterH?: number; className?: string }) {
  const t = new Date(date).getTime();
  const end = until ? new Date(until).getTime() : null;
  const [now, setNow] = useState<number | null>(end);
  useEffect(() => {
    if (end !== null) return;
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0);
    const id = setInterval(tick, 60000);
    return () => { clearTimeout(first); clearInterval(id); };
  }, [end]);
  if (now === null) return <span className={className}>{prefix}…</span>;
  const late = warnAfterH !== undefined && now - t > warnAfterH * 36e5;
  return (
    <span className={className} style={late ? { color: "var(--bad)", fontWeight: 700 } : undefined} title={new Date(t).toLocaleString("fr-FR")}>
      {late && "⏱ "}{prefix}{fmtDuration(now - t)}
    </span>
  );
}
