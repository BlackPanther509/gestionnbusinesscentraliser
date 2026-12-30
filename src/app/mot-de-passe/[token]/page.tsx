import Link from "next/link";
import type { Metadata } from "next";
import { db } from "@/lib/db";
import { tokenHash } from "@/lib/reset";
import { ResetForm } from "../form";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { referrer: "no-referrer" };

export default async function ResetPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const u = await db.user.findFirst({ where: { resetHash: tokenHash(token), resetExpires: { gt: new Date() }, active: true, inviteToken: null }, select: { id: true } });
  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <div className="card w-full max-w-sm !p-7">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.png" alt="Tenacity Dashboard" width={52} height={52} className="mb-5 rounded-xl" />
        {u ? (
          <>
            <h1 className="mb-1 text-xl font-semibold tracking-tight">Nouveau mot de passe</h1>
            <p className="mb-5 text-sm text-muted">Une fois validé, tous tes appareils sont déconnectés.</p>
            <ResetForm token={token} />
          </>
        ) : (
          <>
            <h1 className="mb-1 text-xl font-semibold tracking-tight">Lien expiré</h1>
            <p className="mb-5 text-sm text-muted">Ce lien a déjà servi ou il a plus de 30 minutes.</p>
            <Link className="btn w-full" href="/mot-de-passe">Recevoir un nouveau lien</Link>
          </>
        )}
      </div>
    </div>
  );
}
