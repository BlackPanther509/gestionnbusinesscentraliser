export const dynamic = "force-dynamic";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { SetupForm } from "../login/form";

export default async function SetupPage() {
  if ((await db.user.count()) > 0) redirect("/login");
  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <div className="card w-full max-w-sm !p-7">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.png" alt="Tenacity Dashboard" width={52} height={52} className="mb-5 rounded-xl" />
        <h1 className="mb-1 text-xl font-semibold tracking-tight">Bienvenue 👋</h1>
        <p className="mb-5 text-sm text-zinc-500">Crée le compte administrateur. Tu pourras ensuite inviter ton équipe et connecter tes outils.</p>
        <SetupForm />
      </div>
    </div>
  );
}
