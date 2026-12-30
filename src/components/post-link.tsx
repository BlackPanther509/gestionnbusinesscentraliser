import Link from "next/link";

/** Lien vers un contenu : dans le même onglet si la vidéo se lit dans le dashboard, sinon nouvel onglet signalé par ↗. */
export function PostLink({ video, url, className, children }: { video: string | null; url: string | null; className?: string; children: React.ReactNode }) {
  if (video) return <Link href={video} className={className}>{children}</Link>;
  if (url) return <a href={url} target="_blank" rel="noreferrer" className={className}>{children} ↗</a>;
  return <span className={className}>{children}</span>;
}
