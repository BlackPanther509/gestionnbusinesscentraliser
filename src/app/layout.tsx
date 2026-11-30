import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Meta Elite — Pilotage",
  description: "Système de pilotage : marketing, prospection, sales, delivery, finance, savoir.",
};

// Thème enregistré appliqué avant le premier rendu : la page ne clignote jamais dans la mauvaise couleur.
const THEME_SCRIPT = `(function(d){try{var t=localStorage.getItem('pilotage:theme')||'light';d.dataset.theme=t==='system'?(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'):t;}catch(e){d.dataset.theme='light';}})(document.documentElement);`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" data-theme="light" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link href="https://fonts.googleapis.com/css2?family=Urbanist:wght@400..700&display=swap" rel="stylesheet" />
      </head>
      <body>
        <div className="mesh" aria-hidden="true"><i className="mesh__a" /><i className="mesh__b" /><i className="mesh__c" /></div>
        {children}
      </body>
    </html>
  );
}
