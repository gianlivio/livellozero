"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ALTEZZA,
  DURATE,
  FPS,
  LARGHEZZA,
  preparaStoria,
  type DatiStoria,
} from "./disegna";
import { archivo, plexMono } from "./font";
import stili from "./storie.module.css";

/** In ordine di preferenza: MP4 con H.264, che Instagram accetta senza storie. */
const FORMATI = [
  "video/mp4;codecs=avc1.640028",
  "video/mp4;codecs=avc1.42E028",
  "video/mp4;codecs=avc1",
  "video/mp4",
  "video/webm;codecs=vp9",
  "video/webm;codecs=vp8",
  "video/webm",
];

type Video = { file: File; indirizzo: string; formato: string };

function immagine(src: string): Promise<HTMLImageElement> {
  return new Promise((risolvi, rifiuta) => {
    const img = new Image();
    img.onload = () => risolvi(img);
    img.onerror = () => rifiuta(new Error(`Immagine non caricata: ${src}`));
    img.src = src;
  });
}

function creaRegistratore(flusso: MediaStream): MediaRecorder {
  for (const mimeType of FORMATI) {
    if (!MediaRecorder.isTypeSupported(mimeType)) continue;
    try {
      return new MediaRecorder(flusso, {
        mimeType,
        videoBitsPerSecond: 8_000_000,
      });
    } catch {
      // Dichiarato ma non utilizzabile: si prova il successivo.
    }
  }
  throw new Error("Questo browser non sa registrare né MP4 né WebM.");
}

export default function Storia({
  dati,
  url,
  nomeFile,
  slugItaliano,
}: {
  dati: DatiStoria;
  url: string;
  nomeFile: string;
  slugItaliano: string;
}) {
  const durata = DURATE[dati.formato];
  const scelta = (formato: string, lingua: string) =>
    `/storie-prova?slug=${encodeURIComponent(slugItaliano)}&formato=${formato}&lingua=${lingua}`;
  const canvas = useRef<HTMLCanvasElement>(null);
  /** Da quando si conta il tempo dell'animazione: la registrazione riparte da 0. */
  const inizio = useRef(0);
  const registratore = useRef<MediaRecorder | null>(null);

  const [pronto, setPronto] = useState(false);
  const [avanzamento, setAvanzamento] = useState<number | null>(null);
  const [video, setVideo] = useState<Video | null>(null);
  const [messaggio, setMessaggio] = useState("");

  // dati arriva dal server e la pagina cambia key a ogni articolo: basta una volta.
  const datiIniziali = useRef(dati);

  useEffect(() => {
    let fermo = false;
    let richiesta = 0;

    async function avvia() {
      const d = datiIniziali.current;
      const ctx = canvas.current?.getContext("2d");
      if (!ctx) throw new Error("Canvas 2D non disponibile");

      const famiglie = {
        archivo: archivo.style.fontFamily,
        mono: plexMono.style.fontFamily,
      };
      // Il canvas non aspetta i font: vanno chiesti prima, con i testi veri,
      // cosi' arrivano anche i sottoinsiemi con i caratteri accentati.
      const campione = `LIVELLO ZERO ${d.titolo} ${d.sezione.toUpperCase()} ${d.data} 0123456789/·…`;
      const [logo, copertina] = await Promise.all([
        immagine("/logo.png"),
        d.copertina ? immagine(d.copertina) : null,
        document.fonts.load(`800 26px ${famiglie.archivo}`, campione),
        document.fonts.load(`600 11px ${famiglie.archivo}`, campione),
        document.fonts.load(`400 11px ${famiglie.mono}`, campione),
      ]);
      if (fermo) return;

      const disegna = preparaStoria(ctx, d, { logo, copertina, ...famiglie });
      let ultimo = 0;
      inizio.current = performance.now();
      disegna(0);

      const giro = (ora: number) => {
        richiesta = requestAnimationFrame(giro);
        // Qualche millisecondo di tolleranza, se no a 60 Hz si scende sotto i 30.
        if (ora - ultimo < 1000 / FPS - 4) return;
        ultimo = ora;
        disegna(Math.max(0, ora - inizio.current) / 1000);
      };
      richiesta = requestAnimationFrame(giro);
      setPronto(true);
    }

    avvia().catch((errore: Error) => setMessaggio(errore.message));
    return () => {
      fermo = true;
      cancelAnimationFrame(richiesta);
      const r = registratore.current;
      if (r && r.state !== "inactive") {
        r.onstop = null;
        r.stop();
      }
    };
  }, []);

  useEffect(() => {
    if (!video) return;
    return () => URL.revokeObjectURL(video.indirizzo);
  }, [video]);

  const crea = useCallback(() => {
    const tavola = canvas.current;
    if (!tavola) return;
    setMessaggio("");
    setVideo(null);

    let flusso: MediaStream | null = null;
    try {
      if (!("captureStream" in tavola) || typeof MediaRecorder === "undefined") {
        throw new Error("Questo browser non sa registrare il canvas.");
      }
      flusso = tavola.captureStream(FPS);
      const r = creaRegistratore(flusso);
      registratore.current = r;
      const pezzi: Blob[] = [];
      let interrotta = "";
      let timer = 0;

      const interrompi = (motivo: string) => {
        interrotta = motivo;
        if (r.state !== "inactive") r.stop();
      };
      // A pagina nascosta l'animazione si ferma: il video verrebbe congelato.
      const nascosta = () => {
        if (document.hidden) {
          interrompi("Registrazione interrotta: la pagina deve restare in primo piano.");
        }
      };
      const pulisci = () => {
        window.clearInterval(timer);
        document.removeEventListener("visibilitychange", nascosta);
        flusso?.getTracks().forEach((traccia) => traccia.stop());
        setAvanzamento(null);
      };

      r.ondataavailable = (e) => {
        if (e.data.size) pezzi.push(e.data);
      };
      r.onerror = () => interrompi("Errore durante la registrazione.");
      r.onstop = () => {
        pulisci();
        if (interrotta) return setMessaggio(interrotta);
        const formato = r.mimeType || pezzi[0]?.type || "";
        const tipo = formato.split(";")[0] || "video/webm";
        const blob = new Blob(pezzi, { type: tipo });
        if (!blob.size) return setMessaggio("La registrazione è venuta vuota.");
        const estensione = tipo === "video/mp4" ? "mp4" : "webm";
        const file = new File([blob], `${nomeFile}.${estensione}`, { type: tipo });
        setVideo({ file, indirizzo: URL.createObjectURL(file), formato });
      };

      r.onstart = () => {
        const partenza = performance.now();
        inizio.current = partenza;
        timer = window.setInterval(() => {
          const quota = (performance.now() - partenza) / (durata * 1000);
          setAvanzamento(Math.min(1, quota));
          if (quota >= 1 && r.state !== "inactive") r.stop();
        }, 50);
      };
      document.addEventListener("visibilitychange", nascosta);
      setAvanzamento(0);
      r.start();
    } catch (errore) {
      flusso?.getTracks().forEach((traccia) => traccia.stop());
      setAvanzamento(null);
      setMessaggio((errore as Error).message);
    }
  }, [nomeFile, durata]);

  function scarica() {
    if (!video) return;
    const a = document.createElement("a");
    a.href = video.indirizzo;
    a.download = video.file.name;
    document.body.append(a);
    a.click();
    a.remove();
  }

  async function condividi() {
    if (!video) return;
    let copia = `Link copiato: ${url}`;
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      copia = `Non sono riuscito a copiare il link, copialo a mano: ${url}`;
    }

    const contenuto = { files: [video.file] };
    if (!navigator.share || !navigator.canShare?.(contenuto)) {
      setMessaggio(
        `${copia}\nQuesto browser non può condividere file: usa "Scarica il video".`
      );
      return;
    }
    setMessaggio(copia);
    try {
      await navigator.share(contenuto);
    } catch (errore) {
      // Chiudere il foglio di condivisione non e' un errore.
      if ((errore as Error).name === "AbortError") return;
      setMessaggio(
        `${copia}\nCondivisione non riuscita (${(errore as Error).name}). Riprova, oppure usa "Scarica il video".`
      );
    }
  }

  const registra = avanzamento !== null;

  return (
    <main className={stili.pagina}>
      <nav className={stili.scelte} aria-label="Formato e lingua">
        {(["reel", "storia"] as const).map((f) => (
          <a
            key={f}
            href={scelta(f, dati.lingua)}
            aria-current={f === dati.formato ? "page" : undefined}
          >
            {f === "reel" ? "Reel" : "Storia"}
          </a>
        ))}
        {(["it", "en"] as const).map((l) => (
          <a
            key={l}
            href={scelta(dati.formato, l)}
            aria-current={l === dati.lingua ? "page" : undefined}
          >
            {l.toUpperCase()}
          </a>
        ))}
      </nav>
      <canvas
        ref={canvas}
        width={LARGHEZZA}
        height={ALTEZZA}
        className={stili.tela}
        aria-label={`Anteprima della storia: ${dati.titolo}`}
      />
      <div className={stili.comandi}>
        <button type="button" onClick={crea} disabled={!pronto || registra}>
          {registra ? "Registro…" : "Crea video"}
        </button>
        {registra && (
          <progress className={stili.barra} max={1} value={avanzamento} />
        )}
        <button type="button" onClick={condividi} disabled={!video}>
          Condividi su Instagram
        </button>
        <button type="button" onClick={scarica} disabled={!video}>
          Scarica il video
        </button>
      </div>
      <p role="status" className={stili.messaggio}>
        {messaggio}
      </p>
      {video && (
        <>
          <p className={stili.nota}>
            Formato usato: {video.formato} —{" "}
            {(video.file.size / 1_000_000).toFixed(1)} MB
          </p>
          <video
            className={stili.tela}
            src={video.indirizzo}
            controls
            playsInline
            loop
            muted
          />
        </>
      )}
    </main>
  );
}
