"use client";
import { useActionState } from "react";
import { login, setupAdmin } from "../actions/auth";

export function LoginForm() {
  const [state, action, pending] = useActionState(login, null);
  return (
    <form action={action} className="space-y-3">
      <div><label className="label">Email</label><input name="email" type="email" required className="input" autoFocus /></div>
      <div><label className="label">Mot de passe</label><input name="password" type="password" required className="input" /></div>
      {state?.error && <p className="text-sm text-red-600">{state.error}</p>}
      <button className="btn w-full" disabled={pending}>{pending ? "Connexion…" : "Se connecter"}</button>
    </form>
  );
}

export function SetupForm() {
  const [state, action, pending] = useActionState(setupAdmin, null);
  return (
    <form action={action} className="space-y-3">
      <div><label className="label">Nom de l&apos;entreprise</label><input name="company" required className="input" /></div>
      <div><label className="label">Ton nom</label><input name="name" required className="input" /></div>
      <div><label className="label">Email</label><input name="email" type="email" required className="input" /></div>
      <div><label className="label">Mot de passe (8+ caractères)</label><input name="password" type="password" required minLength={8} className="input" /></div>
      {state?.error && <p className="text-sm text-red-600">{state.error}</p>}
      <button className="btn w-full" disabled={pending}>{pending ? "Création…" : "Créer mon espace"}</button>
    </form>
  );
}
