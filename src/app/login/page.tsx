export const dynamic = "force-dynamic";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { LoginForm } from "./form";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ mdp?: string }> }) {
  if ((await db.user.count()) === 0) redirect("/setup");
  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <div className="card w-full max-w-sm !p-7">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.png" alt="Tenacity Dashboard" width={52} height={52} className="mb-5 rounded-xl" />
        <h1 className="mb-1 text-xl font-semibold tracking-tight">Connexion</h1>
        <p className="mb-5 text-sm text-zinc-500">Ton système de pilotage business</p>
        {(await searchParams).mdp === "ok" && <p className="mb-4 text-sm font-medium" role="status">Mot de passe changé. Connecte-toi avec le nouveau.</p>}
        <LoginForm />
      </div>
    </div>
  );
}
