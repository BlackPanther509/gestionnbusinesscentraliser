import { currentUser, isOwner } from "@/lib/auth";
import { runAssistant, type Step } from "@/lib/assistant";

export const maxDuration = 120;

/** L'assistant cowork répond en flux : chaque action réalisée part tout de suite vers l'écran (curseur en direct). */
export async function POST(req: Request) {
  const user = await currentUser();
  if (!user) return new Response("non connecté", { status: 401 });
  const body = (await req.json().catch(() => null)) as { messages?: { role: "user" | "assistant"; content: string }[] } | null;
  const history = (body?.messages || []).filter((m) => (m.role === "user" || m.role === "assistant") && typeof m.content === "string" && m.content.trim()).slice(-16).map((m) => ({ role: m.role, content: m.content.slice(0, 4000) }));
  if (!history.length || history[history.length - 1].role !== "user") return new Response("message manquant", { status: 400 });
  const owner = await isOwner(user);
  const enc = new TextEncoder();
  const stream = new ReadableStream({
    async start(ctrl) {
      const emit = (s: Step) => ctrl.enqueue(enc.encode(JSON.stringify(s) + "\n"));
      try { await runAssistant(history, { user, owner }, emit); }
      catch (e) { const { aiError } = await import("@/lib/ai"); emit({ t: "error", error: aiError(e) }); }
      ctrl.close();
    },
  });
  return new Response(stream, { headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store", "x-accel-buffering": "no" } });
}
