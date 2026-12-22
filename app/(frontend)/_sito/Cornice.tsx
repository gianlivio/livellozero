import localFont from "next/font/local";
import Link from "next/link";
import { CATEGORIE, percorsoCategoria } from "@/lib/articoli";
import {
  altraLingua,
  inLingua,
  LINGUA_PREDEFINITA,
  percorsi,
  type Lingua,
} from "@/lib/lingue";
import { urlInstagram } from "@/lib/sito";
import { testi } from "@/lib/testi";
import CampoRicerca from "./CampoRicerca";
import Marchio from "./Marchio";
import InterruttoreTema from "./InterruttoreTema";
import SelettoreLingua from "./SelettoreLingua";
import "./globals.css";

/**
 * La cornice del sito — font, testata, piede — sta qui e non nel layout
 * perche' serve a piu' radici: il layout di (it) e la global-not-found, che
 * per forza di cose il layout non ce l'ha.
 */

// I font sono nel progetto (app/fonts, licenza OFL) e non scaricati da Google:
// lo scaricamento durante la build e' fallito due volte a dicembre 2026 e ha
// bloccato il deploy. Stessi caratteri e pesi di prima, solo l'alfabeto latino.
const archivo = localFont({
  src: [
    { path: "../../fonts/archivo-latin-500-normal.woff2", weight: "500", style: "normal" },
    { path: "../../fonts/archivo-latin-600-normal.woff2", weight: "600", style: "normal" },
    { path: "../../fonts/archivo-latin-700-normal.woff2", weight: "700", style: "normal" },
    { path: "../../fonts/archivo-latin-800-normal.woff2", weight: "800", style: "normal" },
  ],
  variable: "--font-archivo",
  display: "swap",
});

const ibmPlexSans = localFont({
  src: [
    { path: "../../fonts/ibm-plex-sans-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "../../fonts/ibm-plex-sans-latin-500-normal.woff2", weight: "500", style: "normal" },
    { path: "../../fonts/ibm-plex-sans-latin-600-normal.woff2", weight: "600", style: "normal" },
  ],
  variable: "--font-ibm-plex-sans",
  display: "swap",
});

const ibmPlexMono = localFont({
  src: [{ path: "../../fonts/ibm-plex-mono-latin-400-normal.woff2", weight: "400", style: "normal" }],
  variable: "--font-ibm-plex-mono",
  display: "swap",
});

export const classiFont = `${archivo.variable} ${ibmPlexSans.variable} ${ibmPlexMono.variable}`;

export const scriptTema = `(function () {
  try {
    var tema = localStorage.getItem("tema");
    if (tema === "chiaro" || tema === "scuro") {
      document.documentElement.dataset.tema = tema;
    }
  } catch (e) {}
})();`;

export function Testata({
  lingua = LINGUA_PREDEFINITA,
}: {
  lingua?: Lingua;
}) {
  const t = testi(lingua);
  const p = percorsi(lingua);
  return (
    <header className="testata">
      <div className="guscio testata-interna">
        <Link href={p.home} className="marchio">
          <Marchio />
          <span className="marchio-nome">LIVELLO ZERO</span>
        </Link>
        <nav className="navigazione">
          {CATEGORIE.map((categoria) => (
            <Link
              href={percorsoCategoria(categoria.chiave, lingua)}
              key={categoria.chiave}
            >
              {inLingua(categoria.nome, lingua)}
            </Link>
          ))}
          <Link href={p.chiSono}>{t.chiSono}</Link>
        </nav>
        <CampoRicerca lingua={lingua} />
        <SelettoreLingua
          verso={altraLingua(lingua)}
          home={percorsi(altraLingua(lingua)).home}
          testo={t.selettoreLingua}
          etichetta={t.selettoreEtichetta}
          linguaEtichetta={t.selettoreEtichettaLingua}
        />
        <InterruttoreTema etichetta={t.cambiaTema} />
      </div>
    </header>
  );
}

export function Piede({ lingua = LINGUA_PREDEFINITA }: { lingua?: Lingua }) {
  const t = testi(lingua);
  const p = percorsi(lingua);
  return (
    <footer className="guscio piede">
      <p>{t.piede}</p>
      <div className="piede-link">
        <Link href={p.progetto}>{t.progetto}</Link>
        <Link href={p.chiSono}>{t.chiSono}</Link>
        <a href={urlInstagram} rel="noreferrer" target="_blank">
          {t.instagram}
        </a>
      </div>
    </footer>
  );
}
