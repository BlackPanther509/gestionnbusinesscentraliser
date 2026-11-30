"use client";
import { useRef, useState, useTransition } from "react";
import { sendMessage, suggestRepliesAction } from "@/app/actions/prospection";
import { Submit } from "@/components/forms";

export function Composer({ leadId, connected }: { leadId: string; connected: boolean }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const [sugg, setSugg] = useState<{ analysis: string; replies: string[] } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const suggest = () => start(async () => {
    setErr(null);
    const r = await suggestRepliesAction(leadId);
    if (r.ok) setSugg({ analysis: r.analysis, replies: r.replies }); else setErr(r.error);
  });
  return (
    <div className="border-t border-zinc-200 p-3">
      {sugg && (
        <div className="mb-2 rounded-lg bg-indigo-50 p-2 text-xs">
          <div className="mb-1 text-indigo-900">🧠 {sugg.analysis}</div>
          <div className="space-y-1">{sugg.replies.map((r, i) => <button key={i} type="button" onClick={() => { if (ref.current) ref.current.value = r; }} className="block w-full rounded bg-white/[0.05] p-2 text-left text-zinc-700 hover:ring-2 hover:ring-indigo-200">{r}</button>)}</div>
        </div>
      )}
      {err && <div className="mb-2 text-xs text-red-600">{err}</div>}
      <form ref={formRef} action={async (fd) => { await sendMessage(fd); formRef.current?.reset(); setSugg(null); }} className="space-y-2">
        <input type="hidden" name="leadId" value={leadId} />
        <textarea ref={ref} name="text" rows={3} className="input" placeholder={connected ? "Écris ton message (envoyé directement sur la plateforme)…" : "Message (journalisé — conversation non connectée à Unipile)"} />
        <div className="flex flex-wrap items-center gap-2">
          <Submit pendingText="Envoi…">{connected ? "Envoyer" : "Enregistrer mon message"}</Submit>
          <button type="button" className="btn-ghost" disabled={pending} onClick={suggest}>{pending ? "Claude réfléchit…" : "✨ Aide à la réponse IA"}</button>
          <label className="ml-auto flex items-center gap-1 text-xs text-zinc-500"><select name="direction" className="input !w-auto !py-1 !text-xs"><option value="OUT">Mon message</option><option value="IN">Réponse du prospect (saisie manuelle)</option></select></label>
          {connected && <label className="flex items-center gap-1 text-xs text-zinc-500"><input type="checkbox" name="logOnly" /> journaliser sans envoyer</label>}
        </div>
      </form>
    </div>
  );
}
