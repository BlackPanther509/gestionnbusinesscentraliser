import { db } from "@/lib/db";
import { PageHeader, Card } from "@/components/ui";

export default async function MapPage() {
  const [docs, leads, clients, posts, calls, msgs, tx, insights] = await Promise.all([
    db.knowledgeDoc.findMany({ select: { folder: true, content: true } }),
    db.lead.count(), db.client.count(), db.post.count(), db.call.count(), db.message.count(), db.transaction.count(), db.competitorInsight.count(),
  ]);
  const folders = new Map<string, number>();
  docs.forEach((d) => folders.set(d.folder, (folders.get(d.folder) || 0) + d.content.length));
  const knowledge = [...folders].map(([name, size]) => ({ name, label: `${Math.round(size / 1000)}k car.`, w: size / 1000, color: "#2f5c50" }));
  const data = [
    { name: "Leads", w: leads / 10, label: `${leads}`, color: "#d7a91b" }, { name: "Messages", w: msgs / 50, label: `${msgs}`, color: "#d7a91b" },
    { name: "Clients", w: clients, label: `${clients}`, color: "#c8431f" }, { name: "Contenus", w: posts / 5, label: `${posts}`, color: "#8e918c" },
    { name: "Appels", w: calls, label: `${calls}`, color: "#2f7a52" }, { name: "Transactions", w: tx / 20, label: `${tx}`, color: "#c8431f" },
    { name: "Veille", w: insights / 3, label: `${insights}`, color: "#2f5c50" },
  ];
  const nodes = [...knowledge, ...data];
  const W = 900, H = 640, cx = W / 2, cy = H / 2;
  const placed = nodes.map((n, i) => {
    const a = (i / nodes.length) * Math.PI * 2 - Math.PI / 2;
    const r = 18 + Math.min(55, Math.sqrt(Math.max(0, n.w)) * 9);
    const dist = 230;
    return { ...n, x: cx + Math.cos(a) * dist, y: cy + Math.sin(a) * dist * 0.8, r };
  });
  return (
    <>
      <PageHeader title="Carte du système" subtitle="Plus une sphère est grosse, plus l'IA et l'équipe ont de contexte sur ce sujet. Vert pin = savoir, autres couleurs = données remontées par les pôles." />
      <Card>
        <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full">
          {placed.map((n) => <line key={"l" + n.name} x1={cx} y1={cy} x2={n.x} y2={n.y} style={{ stroke: "var(--line-2)" }} strokeWidth={1.5} />)}
          <circle cx={cx} cy={cy} r={70} style={{ fill: "var(--ink)" }} />
          <text x={cx} y={cy - 4} textAnchor="middle" style={{ fill: "var(--on-ink)" }} fontSize={16} fontWeight={600}>Agent IA</text>
          <text x={cx} y={cy + 16} textAnchor="middle" style={{ fill: "var(--on-ink)", opacity: .7 }} fontSize={12}>+ équipe</text>
          {placed.map((n) => (
            <g key={n.name}>
              <circle cx={n.x} cy={n.y} r={n.r} fill={n.color} fillOpacity={0.15} stroke={n.color} strokeWidth={2} />
              <text x={n.x} y={n.y - 2} textAnchor="middle" fontSize={12} fontWeight={600} style={{ fill: "var(--text)" }}>{n.name}</text>
              <text x={n.x} y={n.y + 13} textAnchor="middle" fontSize={10} style={{ fill: "var(--muted)" }}>{n.label}</text>
            </g>
          ))}
        </svg>
      </Card>
    </>
  );
}
