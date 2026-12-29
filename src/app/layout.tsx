import type { Metadata, Viewport } from "next";
import "./globals.css";
import "./glass.css";

export const metadata: Metadata = {
  title: "Tenacity Dashboard",
  description: "Système de pilotage : marketing, prospection, sales, delivery, finance, savoir.",
  applicationName: "Tenacity Dashboard",
  appleWebApp: { capable: true, title: "Tenacity", statusBarStyle: "black-translucent" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width", initialScale: 1, viewportFit: "cover",
  themeColor: [{ media: "(prefers-color-scheme: light)", color: "#f2f3ee" }, { media: "(prefers-color-scheme: dark)", color: "#121212" }],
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
