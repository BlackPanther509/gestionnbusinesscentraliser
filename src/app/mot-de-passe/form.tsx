"use client";
import { useActionState } from "react";
import { forgotPassword, resetPassword } from "../actions/auth";

export function ForgotForm() {
  const [state, action, pending] = useActionState(forgotPassword, null);
  if (state?.sent) return (
    <div className="space-y-3 text-sm" role="status">
      <p>Si un compte existe avec cet email, le lien arrive dans quelques instants. Il marche pendant 30 minutes.</p>
      <p className="text-muted">Rien reçu ? Regarde dans les spams, ou <button type="button" className="underline" onClick={() => window.location.reload()}>recommence</button>.</p>
    </div>
  );
  return (
    <form action={action} className="space-y-3">
      <div><label className="label" htmlFor="email">Email</label><input id="email" name="email" type="email" required className="input" autoFocus autoComplete="username" /></div>
      {state?.error && <p className="text-sm text-red-600" role="alert">{state.error}</p>}
      <button className="btn w-full" disabled={pending}>{pending ? "Envoi…" : "Recevoir le lien"}</button>
      <p className="text-center text-sm"><a className="underline" href="/login">Retour à la connexion</a></p>
    </form>
  );
}

export function ResetForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState(resetPassword.bind(null, token), null);
  return (
    <form action={action} className="space-y-3">
      <div><label className="label" htmlFor="p1">Nouveau mot de passe (10 caractères minimum)</label><input id="p1" name="password" type="password" required minLength={10} maxLength={200} className="input" autoFocus autoComplete="new-password" /></div>
      <div><label className="label" htmlFor="p2">Confirme le mot de passe</label><input id="p2" name="confirm" type="password" required minLength={10} maxLength={200} className="input" autoComplete="new-password" /></div>
      {state?.error && <p className="text-sm text-red-600" role="alert">{state.error}</p>}
      <button className="btn w-full" disabled={pending}>{pending ? "Changement…" : "Changer mon mot de passe"}</button>
    </form>
  );
}
