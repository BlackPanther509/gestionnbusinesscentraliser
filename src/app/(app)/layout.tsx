import Link from "next/link";
import { headers } from "next/headers";
import { after } from "next/server";
import { maybeCheckAlerts } from "@/lib/alerts";
import { requireUser, isOwner } from "@/lib/auth";
import { db } from "@/lib/db";
import { allowedSections, canAccess, sectionOf, homeOf } from "@/lib/permissions";
import { redirect } from "next/navigation";
import { Shell } from "@/components/shell";
import { LiveRefresh } from "@/components/live";
import { Cowork } from "@/components/cowork";
import { getConfig } from "@/lib/config";
import { logout } from "../actions/auth";

const ROLE: Record<string, string> = { ADMIN: "Administrateur", SETTER: "Setter", CLOSER: "Closer", DELIVERY: "Delivery" };

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const path = (await headers()).get("x-pathname") || "/";
  const now = new Date();
  const [company, followUps, rdvTodo, requests, uncategorized, tasks, stale, toSort] = await Promise.all([
    db.setting.findUnique({ where: { key: "COMPANY_NAME" } }),
    db.lead.count({ where: { status: "FOLLOW_UP" } }),
    db.appointment.count({ where: { startAt: { lt: now }, OR: [{ status: "SCHEDULED" }, { status: "SHOWED", outcome: "PENDING" }] } }),
    db.clientRequest.count({ where: { status: "OPEN" } }),
    db.transaction.count({ where: { category: null } }),
    db.task.count({ where: { assigneeId: user.id, status: { not: "DONE" } } }),
    db.lead.count({ where: { status: "NEW", createdAt: { lt: new Date(now.getTime() - 24 * 36e5) } } }),
    db.conversation.count({ where: { status: "PENDING" } }),
  ]);
  const owner = await isOwner(user);
  const allowed = canAccess(user, sectionOf(path), owner);
  // l'Aperçu n'est pas ouvert à ce membre : il arrive directement sur sa section
  if (!allowed && path === "/" && homeOf(user, owner) !== "/") redirect(homeOf(user, owner));
  after(() => maybeCheckAlerts());
  return (
    <Shell company={company?.value || "Tenacity Dashboard"} user={{ name: user.name, role: ROLE[user.role], avatarUrl: user.avatarUrl }}
      counts={{ followUps, rdvTodo, requests, uncategorized, tasks, stale, toSort }} sections={allowedSections(user, owner)} logout={logout}>
      <LiveRefresh />
      <Cowork ready={!!(await getConfig("ANTHROPIC_API_KEY"))?.startsWith("sk-ant-")} firstName={user.name.split(" ")[0]} />
      {allowed ? children : (
        <div className="card mx-auto mt-10 max-w-lg text-center">
          <h1 className="head__title !text-2xl">Accès non autorisé</h1>
          <p className="mt-3 text-[13.5px] text-muted">Cette section n&apos;est pas ouverte pour ton compte. Demande l&apos;accès au propriétaire de l&apos;espace.</p>
          <Link href="/perso" className="btn btn--ink mt-5">Aller à mes tâches</Link>
        </div>
      )}
    </Shell>
  );
}
