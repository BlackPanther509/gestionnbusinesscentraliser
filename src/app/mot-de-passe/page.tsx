import { ForgotForm } from "./form";

export default function ForgotPage() {
  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <div className="card w-full max-w-sm !p-7">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.png" alt="Tenacity Dashboard" width={52} height={52} className="mb-5 rounded-xl" />
        <h1 className="mb-1 text-xl font-semibold tracking-tight">Mot de passe oublié</h1>
        <p className="mb-5 text-sm text-muted">Tape l&apos;email de ton compte : tu reçois un lien pour en choisir un nouveau.</p>
        <ForgotForm />
      </div>
    </div>
  );
}
