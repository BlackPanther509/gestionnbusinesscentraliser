import { db } from "./db";
import { ask, parseJson } from "./ai";
import { BRIEF } from "./content-plan";
import { getConfig } from "./config";
import { reelMedia } from "./integrations/reels";
import { transcribe } from "./integrations/listen";

export type Variant = { change: string; hook: string; script: string; show: string; end: string };

export async function variantsOf(postId: string) {
  const p = await db.post.findUniqueOrThrow({ where: { id: postId }, include: { account: true } });
  const others = await db.post.findMany({ where: { accountId: p.accountId, id: { not: p.id } }, orderBy: { views: "desc" }, take: 12, select: { caption: true, views: true } });
  const txt = await ask(
    `Tu es le stratège contenu de Teddy. Une de ses vidéos ressort. Propose 5 variantes à tourner pour répliquer ce qui marche.
LA VIDÉO (${p.account.platform}) : « ${(p.caption || "(sans texte)").slice(0, 1200)} »
${p.transcript ? `CE QU'IL DIT DANS LA VIDÉO, minuté :\n${p.transcript.slice(0, 8000)}\n` : ""}CHIFFRES : ${p.views} vues, ${p.likes} likes, ${p.comments} commentaires, ${p.shares} partages${p.duration ? `, ${Math.round(p.duration)} s` : ""}${p.avgWatch ? `, regardée ${p.avgWatch.toFixed(1)} s en moyenne` : ""}.
SES AUTRES VIDÉOS, pour comparer : ${others.map((o) => `« ${(o.caption || "").slice(0, 90)} » (${o.views} vues)`).join(" ; ") || "aucune"}
CADRE DE LA MARQUE :
${BRIEF}
RÈGLES DES VARIANTES (prioritaires sur le cadre) :
- Tu n'as pas les images de la vidéo : n'affirme rien sur ce qu'on y voit.
- Garde le sujet qui a plu, même s'il est plus large que l'agence, et relie-le à l'agence d'acquisition en une seule phrase naturelle.
- Change UNE seule chose par variante, dans cet ordre : première phrase (erreur fréquente), première phrase (question ou curiosité), format, profil visé (salarié, entrepreneur ou étudiant), suite en épisode 2.
- Aucun fait, chiffre ou anecdote inventé : ce qui manque s'écrit entre crochets.
- Script de 30 à 60 secondes, prêt à lire, tutoiement, phrases courtes.
Réponds UNIQUEMENT en JSON : {"variants":[{"change":"ce qui change","hook":"première phrase","script":"…","show":"ce qu'on montre à l'image","end":"appel à l'action"}]}`,
    { effort: "medium" },
  );
  const { variants } = parseJson<{ variants: Variant[] }>(txt);
  if (!variants?.length) throw new Error("Claude n'a renvoyé aucune variante : réessaie.");
  return variants.slice(0, 5);
}

export type Analysis = { at: string; heard: boolean; summary: string; reasons: { title: string; proof: string; fix: string }[]; hook: { now: string; better: string[] }; cut: string; next: string };

/** Pourquoi une vidéo marche ou non : ce qui est dit (écouté si possible), sa couverture et ses chiffres face aux autres. */
export async function analyseReel(postId: string) {
  const p = await db.post.findUniqueOrThrow({ where: { id: postId }, include: { account: true } });
  const media = p.externalId ? await reelMedia({ platform: p.account.platform, handle: p.account.handle, externalId: p.externalId }).catch(() => null) : null;
  let transcript = p.transcript;
  // Instagram donne le fichier : l'écoute est automatique
  if (!transcript && media?.video && (await getConfig("GROQ_API_KEY"))) {
    const v = await fetch(media.video, { signal: AbortSignal.timeout(40_000), cache: "no-store" });
    if (v.ok) {
      transcript = await transcribe(await v.blob(), "video.mp4");
      await db.post.update({ where: { id: postId }, data: { transcript } });
    }
  }
  const others = await db.post.findMany({ where: { accountId: p.accountId, id: { not: p.id } }, orderBy: { publishedAt: "desc" }, take: 20 });
  const line = (x: typeof p | (typeof others)[number]) => `« ${(x.caption || "(sans texte)").slice(0, 120)} » : ${x.views} vues, ${x.likes} likes, ${x.comments} com., ${x.shares} partages${x.duration ? `, ${Math.round(x.duration)} s` : ""}${x.avgWatch ? `, regardée ${x.avgWatch.toFixed(1)} s en moyenne` : ""}${x.avgPct ? ` (${x.avgPct.toFixed(0)} %)` : ""}${x.skipRate !== null ? `, ${x.skipRate.toFixed(0)} % partent avant 3 s` : ""}`;
  const image = await (async () => {
    if (!media?.cover) return null;
    const r = await fetch(media.cover, { signal: AbortSignal.timeout(10_000), cache: "no-store" });
    const type = (r.headers.get("content-type") || "").split(";")[0];
    if (!r.ok || !["image/jpeg", "image/png", "image/webp"].includes(type)) return null;
    return { type: type as "image/jpeg", data: Buffer.from(await r.arrayBuffer()).toString("base64") };
  })().catch(() => null);
  const prompt = `Tu es le coach contenu de Teddy (Tenacity Circle). Dis-lui franchement pourquoi cette vidéo a marché ou n'a pas marché, et quoi changer.
LA VIDÉO (${p.account.platform}) : ${line(p)}
${transcript ? `CE QU'IL DIT, minuté :\n${transcript.slice(0, 12000)}` : "CE QU'IL DIT : inconnu, la vidéo n'a pas été écoutée. Ne commente ni ses paroles, ni son rythme, ni sa voix."}
${image ? "Sa couverture est jointe." : "Sa couverture n'est pas disponible : n'en parle pas."}
SES AUTRES VIDÉOS DU MÊME COMPTE :
${others.map((o) => `- ${line(o)}`).join("\n") || "(aucune)"}
CADRE DE LA MARQUE :
${BRIEF}
RÈGLES :
- Tutoiement, présent, phrases courtes, mots simples. Pas de flatterie.
- 2 à 4 raisons, de la plus probable à la moins probable. Chacune s'appuie sur une preuve citée : un chiffre ci-dessus, une phrase dite avec son minutage, ou un élément visible de la couverture. Sans preuve, pas de raison.
- Compare seulement avec ses autres vidéos. N'invente aucune moyenne du marché ni aucun fonctionnement secret de l'algorithme.
- Tu ne vois que la couverture, pas la vidéo. Les raisons sont des pistes : s'il y a peu de vidéos à comparer, dis-le dans le résumé.
- hook.now : sa première phrase telle qu'il la dit${transcript ? "" : " (écris « inconnue »)"}. hook.better : 3 premières phrases plus fortes sur le même sujet, comprises tout de suite, sans fait inventé.
- cut : ce qu'il faut couper ou avancer, avec le minutage${transcript ? "" : " (écris « Écoute la vidéo pour le savoir. »)"}.
- next : la prochaine action, une seule.
Réponds UNIQUEMENT en JSON : {"summary":"2 phrases","reasons":[{"title":"…","proof":"…","fix":"…"}],"hook":{"now":"…","better":["…","…","…"]},"cut":"…","next":"…"}`;
  const txt = await ask(prompt, { effort: "medium", ...(image ? { messages: [{ role: "user" as const, content: [{ type: "image" as const, source: { type: "base64" as const, media_type: image.type, data: image.data } }, { type: "text" as const, text: prompt }] }] } : {}) });
  const raw = parseJson<Omit<Analysis, "at" | "heard">>(txt);
  if (!raw?.summary || !Array.isArray(raw.reasons) || !Array.isArray(raw.hook?.better)) throw new Error("Réponse incomplète de Claude : réessaie.");
  const analysis: Analysis = { ...raw, at: new Date().toISOString(), heard: !!transcript };
  await db.post.update({ where: { id: postId }, data: { analysis } });
  return { analysis, transcript };
}
