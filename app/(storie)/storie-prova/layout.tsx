import type { Metadata, Viewport } from "next";

/**
 * Radice a parte: la pagina di prova non deve avere testata e piede del sito,
 * ne' finire sui motori di ricerca.
 */
export const metadata: Metadata = {
  title: "Storia di prova — Livello Zero",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#22262a" };

export default function LayoutStorie({ children }: { children: React.ReactNode }) {
  return (
    <html lang="it">
      <body style={{ margin: 0, background: "#22262a", color: "#e5e8eb" }}>
        {children}
      </body>
    </html>
  );
}
