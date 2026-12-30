"use client";
import { useActionState } from "react";
import { mfaConfirm, mfaDisable, mfaStart } from "@/app/actions/settings";

const Err = ({ m }: { m?: string }) => (m ? <p className="text-[13px] text-red-600" role="alert">{m}</p> : null);

/** Double authentification : un code du téléphone en plus du mot de passe. */
export function TwoFactor({ enabled, left }: { enabled: boolean; left: number }) {
  const [start, startAction, starting] = useActionState(mfaStart, null);
  const [done, confirmAction, confirming] = useActionState(mfaConfirm, null);
  const [off, offAction, stopping] = useActionState(mfaDisable, null);
  if (done?.codes) return (
    <div className="space-y-3 text-[13.5px]">
      <p className="font-semibold">C&apos;est activé. Garde ces 8 codes de secours.</p>
      <p className="text-muted">Chaque code sert une seule fois, si tu perds ton téléphone. Ils ne seront plus jamais affichés : note-les dans un endroit sûr, et ne les envoie à personne.</p>
      <ul className="grid grid-cols-2 gap-2 font-mono text-[14px]">{done.codes.map((c) => <li key={c} className="rounded-lg bg-zinc-100 px-3 py-2">{c}</li>)}</ul>
    </div>
  );
  if (enabled && !off?.off) return (
    <details className="text-[13.5px]">
      <summary className="cursor-pointer">Activée · {left} code{left > 1 ? "s" : ""} de secours restant{left > 1 ? "s" : ""}</summary>
      <form action={offAction} className="mt-3 grid max-w-sm gap-3">
        <div><label className="label" htmlFor="m1">Mot de passe actuel</label><input id="m1" name="current" type="password" required className="input" autoComplete="current-password" /></div>
        <div><label className="label" htmlFor="m2">Code à 6 chiffres</label><input id="m2" name="code" required className="input" autoComplete="one-time-code" /></div>
        <Err m={off?.error} />
        <div><button className="btn-danger" disabled={stopping}>{stopping ? "…" : "Désactiver"}</button></div>
      </form>
    </details>
  );
  if (start?.qr) return (
    <form action={confirmAction} className="grid max-w-sm gap-3 text-[13.5px]">
      <p>1. Scanne ce QR code avec Google Authenticator, Apple Mots de passe ou 1Password.</p>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={start.qr} alt="QR code à scanner avec ton application d'authentification" width={200} height={200} className="rounded-xl" />
      <p className="text-muted">Impossible de scanner ? Tape cette clé : <span className="break-all font-mono">{start.secret}</span></p>
      <div><label className="label" htmlFor="m3">2. Tape le code à 6 chiffres affiché</label><input id="m3" name="code" required className="input" inputMode="numeric" autoComplete="one-time-code" maxLength={7} autoFocus /></div>
      <Err m={done?.error} />
      <div><button className="btn" disabled={confirming}>{confirming ? "Vérification…" : "Activer"}</button></div>
    </form>
  );
  return (
    <form action={startAction} className="grid max-w-sm gap-3 text-[13.5px]">
      <p className="text-muted">Même avec ton mot de passe, personne n&apos;entre sans le code de ton téléphone.</p>
      <div><label className="label" htmlFor="m4">Mot de passe actuel</label><input id="m4" name="current" type="password" required className="input" autoComplete="current-password" /></div>
      <Err m={start?.error} />
      <div><button className="btn" disabled={starting}>{starting ? "…" : "Activer la double authentification"}</button></div>
    </form>
  );
}
