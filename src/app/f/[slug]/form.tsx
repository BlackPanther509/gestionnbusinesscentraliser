"use client";
import { useActionState } from "react";
import { submitForm } from "@/app/actions/public";

type Field = { id: string; label: string; type: string; required: boolean; options: string[] };

export function PublicForm({ slug, fields, utm }: { slug: string; fields: Field[]; utm: Record<string, string> }) {
  const [state, action, pending] = useActionState(submitForm.bind(null, slug), null);
  if (state && "ok" in state && state.ok) {
    return (
      <div className="text-center">
        <div className="mb-3 text-4xl">🎉</div>
        <p className="mb-5 text-zinc-700">{state.thankYou}</p>
        {state.resourceUrl && <a href={state.resourceUrl} target="_blank" className="btn">Accéder à la ressource →</a>}
      </div>
    );
  }
  return (
    <form action={action} className="space-y-4">
      {Object.entries(utm).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      {fields.map((f) => (
        <div key={f.id}>
          <label className="mb-1 block text-sm font-medium text-zinc-700">{f.label}{f.required && " *"}</label>
          {f.type === "textarea" ? <textarea name={f.id} required={f.required} rows={3} className="input" /> :
            f.type === "select" ? <select name={f.id} required={f.required} className="input"><option value="">Choisir…</option>{f.options.map((o) => <option key={o}>{o}</option>)}</select> :
              <input name={f.id} type={["email", "tel", "number", "url"].includes(f.type) ? f.type : "text"} required={f.required} className="input" />}
        </div>
      ))}
      {state && "error" in state && <p className="text-sm text-red-600">{state.error}</p>}
      <button className="btn w-full !py-3" disabled={pending}>{pending ? "Envoi…" : "Recevoir la ressource"}</button>
    </form>
  );
}
