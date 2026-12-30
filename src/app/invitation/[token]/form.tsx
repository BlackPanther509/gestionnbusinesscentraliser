"use client";
import { useActionState } from "react";
import { acceptInvite } from "@/app/actions/public";

export function InviteForm({ token, name }: { token: string; name: string }) {
  const [state, action, pending] = useActionState(acceptInvite.bind(null, token), null);
  return (
    <form action={action} className="space-y-3">
      <div><label className="label">Ton nom</label><input name="name" defaultValue={name} className="input" /></div>
      <div><label className="label">Mot de passe (10 caractères minimum)</label><input name="password" type="password" required minLength={10} className="input" autoComplete="new-password" /></div>
      <div><label className="label">Confirme le mot de passe</label><input name="confirm" type="password" required minLength={10} className="input" autoComplete="new-password" /></div>
      {state?.error && <p className="text-sm text-red-600">{state.error}</p>}
      <button className="btn w-full" disabled={pending}>{pending ? "Activation…" : "Activer mon accès"}</button>
    </form>
  );
}
