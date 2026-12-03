"use client";

import { useDocumentInfo } from "@payloadcms/ui";

/**
 * Nella colonna laterale dell'articolo: i link per creare Reel e storia
 * Instagram. Aprono /storie-prova in una scheda nuova. Il video si fa solo
 * da articoli pubblicati, perche' il link copiato deve esistere davvero.
 */
export default function StorieInstagram() {
  const { id, hasPublishedDoc } = useDocumentInfo();

  const riquadro: React.CSSProperties = {
    margin: "0 0 24px",
    padding: "12px 14px",
    border: "1px solid var(--theme-elevation-150)",
    borderRadius: 4,
  };

  if (!id || !hasPublishedDoc) {
    return (
      <div style={riquadro}>
        <strong>Instagram</strong>
        <p style={{ margin: "6px 0 0", opacity: 0.7 }}>
          Pubblica l&apos;articolo per creare Reel e storia.
        </p>
      </div>
    );
  }

  const link = (formato: "reel" | "storia", lingua: "it" | "en", testo: string) => (
    <a
      href={`/storie-prova?id=${encodeURIComponent(String(id))}&formato=${formato}&lingua=${lingua}`}
      target="_blank"
      rel="noopener"
      style={{ display: "block", padding: "6px 0", fontWeight: 600 }}
    >
      {testo}
    </a>
  );

  return (
    <div style={riquadro}>
      <strong>Instagram</strong>
      {link("reel", "it", "Crea Reel")}
      {link("storia", "it", "Crea storia")}
      {link("reel", "en", "Crea Reel in inglese")}
      {link("storia", "en", "Crea storia in inglese")}
    </div>
  );
}
