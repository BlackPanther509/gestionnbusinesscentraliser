import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { Sidebar } from "@/components/sidebar";
import { logout } from "../actions/auth";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const company = (await db.setting.findUnique({ where: { key: "COMPANY_NAME" } }))?.value || "Pilotage";
  return (
    <div className="min-h-screen">
      <Sidebar user={{ name: user.name, role: user.role }} company={company} logout={logout} />
      <main className="px-4 pb-16 pt-16 lg:ml-64 lg:px-8 lg:pt-8">
        <div className="mx-auto max-w-7xl">{children}</div>
      </main>
    </div>
  );
}
