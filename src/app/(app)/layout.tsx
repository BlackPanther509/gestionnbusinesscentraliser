import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { Sidebar } from "@/components/sidebar";
import { Topbar } from "@/components/topbar";
import { logout } from "../actions/auth";

const ROLE: Record<string, string> = { ADMIN: "Administrateur", SETTER: "Setter", CLOSER: "Closer", DELIVERY: "Delivery" };

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  const [settings, followUps, rdvTodo, requests, uncategorized, tasks, cash] = await Promise.all([
    db.setting.findMany({ where: { key: { in: ["COMPANY_NAME", "MONTHLY_GOAL"] } } }),
    db.lead.count({ where: { status: "FOLLOW_UP" } }),
    db.appointment.count({ where: { startAt: { lt: now }, OR: [{ status: "SCHEDULED" }, { status: "SHOWED", outcome: "PENDING" }] } }),
    db.clientRequest.count({ where: { status: "OPEN" } }),
    db.transaction.count({ where: { category: null } }),
    db.task.count({ where: { assigneeId: user.id, status: { not: "DONE" } } }),
    db.payment.aggregate({ _sum: { amount: true }, where: { status: "succeeded", paidAt: { gte: monthStart } } }),
  ]);
  const company = settings.find((s) => s.key === "COMPANY_NAME")?.value || "Pilotage";
  const target = Number(settings.find((s) => s.key === "MONTHLY_GOAL")?.value || 0);
  const goal = target > 0 ? {
    done: cash._sum.amount || 0, target, daysLeft: monthEnd.getDate() - now.getDate(),
    label: `Objectif de ${now.toLocaleDateString("fr-FR", { month: "long" })}`,
  } : null;
  const initials = user.name.split(" ").map((p) => p[0]).join("").slice(0, 2).toUpperCase();
  return (
    <div className="min-h-screen">
      <Sidebar user={{ name: user.name, role: ROLE[user.role] }} company={company} logout={logout} counts={{ followUps, rdvTodo, requests, uncategorized, tasks }} goal={goal} />
      <main className="px-4 pb-16 pt-16 lg:ml-[264px] lg:px-7 lg:pt-5">
        <div className="mx-auto max-w-[1400px]">
          <Topbar company={company} alerts={followUps + rdvTodo + requests} initials={initials} name={user.name} role={ROLE[user.role]} />
          {children}
        </div>
      </main>
    </div>
  );
}
