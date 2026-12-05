import type { Metadata } from "next";
import { IBM_Plex_Mono, IBM_Plex_Sans, Newsreader, Tiro_Devanagari_Hindi } from "next/font/google";
import { Suspense } from "react";
import { Nav } from "./_ui/nav";
import "./globals.css";

// Plex: institutional, document-like; Newsreader: editorial serif with optical sizes; Tiro for the Devanagari seal.
const sans = IBM_Plex_Sans({ variable: "--font-sans-body", subsets: ["latin"], weight: ["400", "500", "600", "700"] });
const mono = IBM_Plex_Mono({ variable: "--font-mono-code", subsets: ["latin"], weight: ["400", "500", "600"] });
const display = Newsreader({ variable: "--font-display-serif", subsets: ["latin"], axes: ["opsz"], style: ["normal", "italic"] });
const deva = Tiro_Devanagari_Hindi({ variable: "--font-deva-src", subsets: ["devanagari"], weight: "400" });

export const metadata: Metadata = {
  title: "Pramana — Verifiable evidence & judgment",
  description: "Verifiable evidence and judgments on Sethu. Built by Team Rocket.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable} ${display.variable} ${deva.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <Suspense fallback={<div className="h-[60px] bg-navy" />}>
          <Nav />
        </Suspense>
        <div className="flex flex-1 flex-col">{children}</div>
        <footer className="mt-16 border-t border-line">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-6 text-[12.5px] text-muted">
            <span className="flex items-center gap-2">
              <span className="font-display text-[15px] text-ink">Pramana</span>
              <span className="text-stone-300">/</span>
              <span><span className="font-deva">प्रमाण</span> · proof that anyone can check</span>
            </span>
            <span>
              Built by <span className="font-semibold tracking-wide text-ink">Team Rocket</span> · on Sethu
            </span>
          </div>
        </footer>
      </body>
    </html>
  );
}
