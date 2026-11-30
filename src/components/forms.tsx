"use client";
import { useFormStatus } from "react-dom";
import { cn } from "@/lib/utils";

export function Submit({ children, className, pendingText = "…", confirm, formAction }: { children: React.ReactNode; className?: string; pendingText?: string; confirm?: string; formAction?: (fd: FormData) => void | Promise<void> }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} formAction={formAction} className={cn(className || "btn")} onClick={(e) => { if (confirm && !window.confirm(confirm)) e.preventDefault(); }}>
      {pending ? pendingText : children}
    </button>
  );
}

/** Formulaire qui se soumet dès qu'un champ change (selects de statut, etc.). */
export function AutoForm({ action, children, className }: { action: (fd: FormData) => void | Promise<void>; children: React.ReactNode; className?: string }) {
  return (
    <form action={action} className={className} onChange={(e) => (e.currentTarget as HTMLFormElement).requestSubmit()}>
      {children}
    </form>
  );
}

export function CopyField({ value }: { value: string }) {
  return (
    <div className="flex gap-1">
      <input readOnly value={value} className="input font-mono !text-xs" onFocus={(e) => e.currentTarget.select()} />
      <button type="button" className="btn-ghost btn-sm" onClick={() => navigator.clipboard.writeText(value)}>Copier</button>
    </div>
  );
}
