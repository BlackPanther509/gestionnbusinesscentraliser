import { getConfig } from "./config";

export async function sendEmail(to: string, subject: string, html: string): Promise<{ ok: boolean; error?: string }> {
  const key = await getConfig("RESEND_API_KEY");
  const from = (await getConfig("EMAIL_FROM")) || "Pilotage <onboarding@resend.dev>";
  if (!key) return { ok: false, error: "RESEND_API_KEY non configurée" };
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from, to: [to], subject, html }),
  });
  if (!r.ok) return { ok: false, error: `Resend ${r.status}: ${await r.text()}` };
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
