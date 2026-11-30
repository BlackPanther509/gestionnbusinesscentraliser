"use client";
import { useActionState } from "react";
import { submitClientRequest, signContract } from "@/app/actions/public";

export function RequestForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState(submitClientRequest.bind(null, token), null);
  if (state && "ok" in state) return <p className="text-sm text-emerald-700">✓ Demande envoyée, l&apos;équipe revient vers toi rapidement.</p>;
  return (
    <form action={action} className="space-y-2">
      <textarea name="message" rows={3} required className="input" placeholder="Ta question ou ta demande…" />
      {state && "error" in state && <p className="text-sm text-red-600">{state.error}</p>}
      <button className="btn" disabled={pending}>{pending ? "Envoi…" : "Envoyer"}</button>
    </form>
  );
}

export function SignForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState(signContract.bind(null, token), null);
  if (state && "ok" in state) return <div className="rounded-lg bg-emerald-50 p-4 text-emerald-800">✓ Contrat signé. Merci ! Tu peux accéder à ton espace client.</div>;
  return (
    <form action={action} className="space-y-3">
      <div><label className="label">Nom complet (vaut signature)</label><input name="name" required className="input" /></div>
      <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="accept" className="mt-1" /> J&apos;ai lu et j&apos;accepte les termes du contrat ci-dessus.</label>
      {state && "error" in state && <p className="text-sm text-red-600">{state.error}</p>}
      <button className="btn" disabled={pending}>{pending ? "Signature…" : "Signer électroniquement"}</button>
    </form>
  );
}
