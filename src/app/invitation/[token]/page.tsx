import { db } from "@/lib/db";
import { InviteForm } from "./form";

export const dynamic = "force-dynamic";

export default async function InvitationPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const [u, company] = await Promise.all([
    db.user.findFirst({ where: { inviteToken: token, active: true }, select: { name: true, email: true } }),
    db.setting.findUnique({ where: { key: "COMPANY_NAME" } }),
  ]);
  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <div className="card w-full max-w-sm !p-7">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.png" alt="" width={52} height={52} className="mb-5 rounded-xl" />
        {u ? (
          <>
            <h1 className="mb-1 text-xl font-semibold tracking-tight">Rejoins {company?.value || "l'équipe"}</h1>
            <p className="mb-5 text-sm text-muted">Choisis ton mot de passe pour activer ton accès ({u.email}).</p>
            <InviteForm token={token} name={u.name} />
          </>
        ) : (
          <>
            <h1 className="mb-1 text-xl font-semibold tracking-tight">Lien expiré</h1>
            <p className="text-sm text-muted">Cette invitation a déjà été utilisée ou n&apos;existe plus. Demande une nouvelle invitation à l&apos;administrateur.</p>
          </>
        )}
      </div>
    </div>
  );
}
