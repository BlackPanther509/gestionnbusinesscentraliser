import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { Shell } from "@/components/shell";
import { logout } from "../actions/auth";

const ROLE: Record<string, string> = { ADMIN: "Administrateur", SETTER: "Setter", CLOSER: "Closer", DELIVERY: "Delivery" };

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const now = new Date();
  const [company, followUps, rdvTodo, requests, uncategorized, tasks] = await Promise.all([
    db.setting.findUnique({ where: { key: "COMPANY_NAME" } }),
    db.lead.count({ where: { status: "FOLLOW_UP" } }),
    db.appointment.count({ where: { startAt: { lt: now }, OR: [{ status: "SCHEDULED" }, { status: "SHOWED", outcome: "PENDING" }] } }),
    db.clientRequest.count({ where: { status: "OPEN" } }),
    db.transaction.count({ where: { category: null } }),
    db.task.count({ where: { assigneeId: user.id, status: { not: "DONE" } } }),
  ]);
  return (
    <Shell company={company?.value || "Pilotage"} user={{ name: user.name, role: ROLE[user.role] }} counts={{ followUps, rdvTodo, requests, uncategorized, tasks }} logout={logout}>
      {children}
    </Shell>
  );
}
