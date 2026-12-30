"use client";
import Link from "next/link";
import { useActionState } from "react";
import { login, loginCode, setupAdmin } from "../actions/auth";

export function LoginForm() {
  const [state, action, pending] = useActionState(login, null);
  if (state?.code) return <CodeForm />;
  return (
    <form action={action} className="space-y-3">
      <div><label className="label">Email</label><input name="email" type="email" required className="input" autoFocus autoComplete="username" /></div>
      <div><label className="label">Mot de passe</label><input name="password" type="password" required className="input" autoComplete="current-password" /></div>
      {state?.error && <p className="text-sm text-red-600">{state.error}</p>}
      <button className="btn w-full" disabled={pending}>{pending ? "Connexion…" : "Se connecter"}</button>
      <p className="text-center text-sm"><Link className="underline" href="/mot-de-passe">Mot de passe oublié ?</Link></p>
    </form>
  );
}

function CodeForm() {
  const [state, action, pending] = useActionState(loginCode, null);
  return (
    <form action={action} className="space-y-3">
      <p className="text-sm">Ouvre ton application d&apos;authentification et tape le code à 6 chiffres.</p>
      <div><label className="label" htmlFor="code">Code</label><input id="code" name="code" required className="input" autoFocus autoComplete="one-time-code" maxLength={20} spellCheck={false} /></div>
      {state?.error && <p className="text-sm text-red-600" role="alert">{state.error}</p>}
      <button className="btn w-full" disabled={pending}>{pending ? "Vérification…" : "Valider"}</button>
      <p className="text-xs text-zinc-500">Téléphone perdu ? Tape un de tes codes de secours. <a className="underline" href="/login">Recommencer</a></p>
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
      <div><label className="label">Mot de passe (10 caractères minimum)</label><input name="password" type="password" required minLength={10} className="input" /></div>
      {state?.error && <p className="text-sm text-red-600">{state.error}</p>}
      <button className="btn w-full" disabled={pending}>{pending ? "Création…" : "Créer mon espace"}</button>
    </form>
  );
}
