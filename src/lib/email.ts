import { getConfig } from "./config";

const WEBMAIL = /@(gmail|googlemail|hotmail|outlook|live|yahoo|icloud|me|aol|proton|protonmail|orange|free|sfr|laposte)\./i;

export async function sendEmail(to: string, subject: string, html: string): Promise<{ ok: boolean; error?: string }> {
  const key = await getConfig("RESEND_API_KEY");
  if (!key) return { ok: false, error: "Emails non configurés : ajoute ta clé Resend dans Réglages → Intégrations" };
  const company = (await getConfig("COMPANY_NAME")) || "Tenacity";
  let from = (await getConfig("EMAIL_FROM")) || "";
  let replyTo: string | undefined;
  // Resend refuse d'envoyer « depuis » une adresse Gmail/Hotmail : on envoie depuis l'adresse de test
  // de Resend et les réponses arrivent quand même sur ton adresse.
  if (!from || WEBMAIL.test(from)) {
    replyTo = from.match(/[^\s<>]+@[^\s<>]+/)?.[0];
    from = `${company} <onboarding@resend.dev>`;
  }
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from, to: [to], subject, html, ...(replyTo ? { reply_to: replyTo } : {}) }),
  });
  if (!r.ok) {
    const t = await r.text();
    if (/only send testing emails|verify a domain|domain is not verified/i.test(t))
      return { ok: false, error: "Resend n'envoie qu'à ta propre adresse tant que ton nom de domaine n'est pas vérifié. Vérifie ton domaine sur resend.com → Domains, puis mets EMAIL_FROM = Tenacity <contact@tondomaine.com>" };
    if (r.status === 401 || r.status === 403) return { ok: false, error: `Clé Resend refusée (${r.status}) : ${t.slice(0, 160)}` };
    return { ok: false, error: `Resend ${r.status} : ${t.slice(0, 200)}` };
  }
  return { ok: true };
}

export function emailLayout(title: string, body: string, cta?: { label: string; url: string }) {
  return `<!doctype html><html><body style="margin:0;background:#f4f4f5;font-family:-apple-system,Segoe UI,Roboto,sans-serif">
  <div style="max-width:560px;margin:32px auto;background:#fff;border-radius:12px;padding:32px;color:#18181b">
  <h1 style="font-size:20px;margin:0 0 16px">${title}</h1>
  <div style="font-size:15px;line-height:1.6;color:#3f3f46">${body}</div>
  ${cta ? `<a href="${cta.url}" style="display:inline-block;margin-top:24px;background:#4f46e5;color:#fff;text-decoration:none;padding:12px 20px;border-radius:8px;font-weight:600">${cta.label}</a>` : ""}
  </div></body></html>`;
}
