import Anthropic from "@anthropic-ai/sdk";
import { requireConfig } from "./config";

export const AI_MODEL = "claude-opus-5-5";

export async function anthropic() {
  const key = await requireConfig("ANTHROPIC_API_KEY");
  if (!key.startsWith("sk-ant-")) throw new Error("La clé Claude enregistrée n'est pas une clé API Anthropic (elle doit commencer par sk-ant-). Remplace-la dans Réglages → Intégrations → IA.");
  return new Anthropic({ apiKey: key });
}

/** Traduit les erreurs de l'API Claude en message clair. */
export function aiError(e: unknown) {
  const m = e instanceof Error ? e.message : String(e);
  if (/authentication_error|invalid x-api-key|invalid bearer/i.test(m)) return "Clé Claude refusée par Anthropic (invalide ou révoquée). Crée une nouvelle clé sur console.anthropic.com et colle-la dans Réglages → Intégrations.";
  if (/credit balance|billing|insufficient/i.test(m)) return "Crédit Anthropic épuisé : recharge ton compte sur console.anthropic.com → Billing.";
  if (/rate_limit|429/i.test(m)) return "Trop de demandes à Claude en même temps : réessaie dans une minute.";
  if (/overloaded|529/i.test(m)) return "Claude est surchargé en ce moment : réessaie dans quelques instants.";
  return m;
}

type AskOpts = {
  system?: string;
  maxTokens?: number;
  effort?: "low" | "medium" | "high" | "xhigh" | "max";
  webSearch?: boolean;
  messages?: Anthropic.Beta.BetaMessageParam[];
};

/** Appel Claude simple → texte. Fallback serveur activé en cas de refus. */
export async function ask(prompt: string, opts: AskOpts = {}): Promise<string> {
  const client = await anthropic();
  const messages: Anthropic.Beta.BetaMessageParam[] = opts.messages ?? [{ role: "user", content: prompt }];
  const tools: Anthropic.Beta.BetaToolUnion[] = opts.webSearch
    ? [{ type: "web_search_20260209", name: "web_search", max_uses: 12 }]
    : [];

  let final: Anthropic.Beta.BetaMessage | null = null;
  // boucle pause_turn (recherches web longues)
  for (let i = 0; i < 5; i++) {
    const stream = client.beta.messages.stream({
      model: AI_MODEL,
      max_tokens: opts.maxTokens ?? 16000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: opts.effort ?? "medium" },
      ...(opts.system ? { system: opts.system } : {}),
      ...(tools.length ? { tools } : {}),
      messages,
    });
    final = await stream.finalMessage();
    if (final.stop_reason === "pause_turn") {
      messages.push({ role: "assistant", content: final.content });
      continue;
    }
    break;
  }
  if (!final) throw new Error("Pas de réponse de Claude");
  if (final.stop_reason === "refusal") throw new Error("Claude a refusé cette demande.");
  return final.content
    .filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text")
    .map((b) => b.text)
    .join("")
    .trim();
}

/** Extrait le premier bloc JSON d'une réponse. */
export function parseJson<T>(text: string): T {
  const m = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const raw = m ? m[1] : text.slice(Math.min(...[text.indexOf("{"), text.indexOf("[")].filter((i) => i >= 0)));
  return JSON.parse(raw.trim());
}
