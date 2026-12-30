import { getConfig } from "../config";

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

/** Écoute une vidéo ou un son et renvoie ce qui est dit, avec le minutage. */
export async function transcribe(media: Blob, name: string) {
  const key = await getConfig("GROQ_API_KEY");
  if (!key) throw new Error("Ajoute ta clé Groq dans Réglages → Intégrations → IA pour que le dashboard écoute tes vidéos.");
  if (media.size > 25_000_000) throw new Error("Vidéo trop lourde (plus de 25 Mo) : colle ce que tu dis dans la case.");
  const form = new FormData();
  form.set("file", media, name);
  form.set("model", "whisper-large-v3-turbo");
  form.set("language", "fr");
  form.set("response_format", "verbose_json");
  const r = await fetch("https://api.groq.com/openai/v1/audio/transcriptions", { method: "POST", headers: { Authorization: `Bearer ${key}` }, body: form, signal: AbortSignal.timeout(50_000), cache: "no-store" });
  const b = (await r.json().catch(() => ({}))) as { text?: string; segments?: { start: number; text: string }[]; error?: { message?: string } };
  if (!r.ok) throw new Error(r.status === 401 ? "Clé Groq refusée : vérifie-la dans Réglages → Intégrations → IA." : `Écoute impossible : ${b.error?.message || r.status}`);
  const text = b.segments?.length ? b.segments.map((s) => `[${clock(s.start)}] ${s.text.trim()}`).join("\n") : (b.text || "").trim();
  if (!text) throw new Error("Aucune parole entendue dans cette vidéo.");
  return text.slice(0, 20_000);
}
