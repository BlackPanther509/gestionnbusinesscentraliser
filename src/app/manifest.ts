import type { MetadataRoute } from "next";

/** Rend l'app installable sur téléphone (écran d'accueil, plein écran, sans barre du navigateur). */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Tenacity Dashboard",
    short_name: "Tenacity",
    description: "Pilotage du business : marketing, prospection, sales, delivery, finance.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#111412",
    theme_color: "#111412",
    lang: "fr",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Pipeline", url: "/prospection/pipeline" },
      { name: "Jarvis", url: "/jarvis" },
      { name: "Rendez-vous", url: "/sales/rdv" },
    ],
  };
}
