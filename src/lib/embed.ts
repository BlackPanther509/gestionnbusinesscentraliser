/** Transforme un lien (YouTube, Vimeo, Loom, Google Drive/Docs, PDF, mp4…) en lecteur intégré dans l'app. */
export type Embed = { kind: "iframe" | "video" | "link"; src: string; provider: string; thumb?: string; ratio: "video" | "doc" };

export function toEmbed(raw?: string | null): Embed | null {
  if (!raw) return null;
  let u: URL;
  try { u = new URL(raw.trim()); } catch { return null; }
  if (u.protocol !== "https:" && u.protocol !== "http:") return null;
  const h = u.hostname.replace(/^www\./, "");
  const path = u.pathname;

  // YouTube : watch?v=, youtu.be/, shorts/, embed/, live/
  const yt = h === "youtu.be" ? path.slice(1) : /youtube\.com$/.test(h) ? (u.searchParams.get("v") || path.match(/\/(shorts|embed|live)\/([\w-]{6,})/)?.[2]) : null;
  if (yt) return { kind: "iframe", src: `https://www.youtube-nocookie.com/embed/${yt}?rel=0&modestbranding=1`, provider: "YouTube", thumb: `https://i.ytimg.com/vi/${yt}/hqdefault.jpg`, ratio: "video" };

  const vimeo = /vimeo\.com$/.test(h) ? path.match(/\/(?:video\/)?(\d+)/)?.[1] : null;
  if (vimeo) return { kind: "iframe", src: `https://player.vimeo.com/video/${vimeo}`, provider: "Vimeo", ratio: "video" };

  const loom = /loom\.com$/.test(h) ? path.match(/\/(?:share|embed)\/([\w]+)/)?.[1] : null;
  if (loom) return { kind: "iframe", src: `https://www.loom.com/embed/${loom}`, provider: "Loom", thumb: `https://cdn.loom.com/sessions/thumbnails/${loom}-with-play.gif`, ratio: "video" };

  if (h === "drive.google.com") {
    const id = path.match(/\/file\/d\/([\w-]+)/)?.[1] || u.searchParams.get("id");
    if (id) return { kind: "iframe", src: `https://drive.google.com/file/d/${id}/preview`, provider: "Google Drive", ratio: "video" };
  }
  if (h === "docs.google.com") {
    const m = path.match(/^\/(document|spreadsheets|presentation|forms)\/d\/([\w-]+)/);
    if (m) return { kind: "iframe", src: `https://docs.google.com/${m[1]}/d/${m[2]}/${m[1] === "presentation" ? "embed" : "preview"}`, provider: "Google " + ({ document: "Docs", spreadsheets: "Sheets", presentation: "Slides", forms: "Forms" } as Record<string, string>)[m[1]], ratio: m[1] === "presentation" ? "video" : "doc" };
  }
  if (/canva\.com$/.test(h) && /\/design\//.test(path)) return { kind: "iframe", src: `https://www.canva.com${path.replace(/\/(edit|view).*$/, "")}/view?embed`, provider: "Canva", ratio: "video" };
  if (/notion\.(so|site)$/.test(h)) return { kind: "iframe", src: u.toString(), provider: "Notion", ratio: "doc" };
  if (/\.(mp4|webm|mov|m4v)$/i.test(path)) return { kind: "video", src: u.toString(), provider: "Vidéo", ratio: "video" };
  if (/\.pdf$/i.test(path)) return { kind: "iframe", src: `https://docs.google.com/viewer?embedded=true&url=${encodeURIComponent(u.toString())}`, provider: "PDF", ratio: "doc" };
  if (/\.(docx?|xlsx?|pptx?)$/i.test(path)) return { kind: "iframe", src: `https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(u.toString())}`, provider: "Office", ratio: "doc" };
  return { kind: "link", src: u.toString(), provider: h, ratio: "doc" };
}
