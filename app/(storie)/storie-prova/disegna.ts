import type { Lingua } from "@/lib/lingue";
import type { Categoria } from "@/lib/sezioni";

export type DatiStoria = {
  lingua: Lingua;
  categoria: Categoria;
  sezione: string;
  titolo: string;
  copertina: string | null;
  minuti: number;
  data: string;
  voto: string | null;
};

export type Risorse = {
  logo: HTMLImageElement;
  copertina: HTMLImageElement | null;
  archivo: string;
  mono: string;
};

/** Le misure sono a 360x640: il canvas e' tre volte tanto. */
const SCALA = 3;
const L = 360;
const A = 640;
export const LARGHEZZA = L * SCALA;
export const ALTEZZA = A * SCALA;
export const DURATA = 10;
export const FPS = 30;

const ROSA = "#ff3dbe";
const FONDO = "#22262a";
const ORIZZONTE = 430;
const MARGINE = 24;
const ALTO = 76;
const BASSO = A - 112;
const COPERTINA = { x: MARGINE, y: 114, l: 312, a: 176, r: 8 };

const rosa = (alfa: number) => `rgba(255, 61, 190, ${alfa})`;
/** Un'onda che chiude il giro in DURATA secondi se i cicli sono interi. */
const onda = (t: number, cicli: number) =>
  Math.sin((t / DURATA) * cicli * Math.PI * 2);
const parte = (n: number) => n - Math.floor(n);

type Ctx = CanvasRenderingContext2D;

function tela(l: number, a: number): [HTMLCanvasElement, Ctx] {
  const c = document.createElement("canvas");
  c.width = l;
  c.height = a;
  const ctx = c.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D non disponibile");
  return [c, ctx];
}

/** roundRect non c'e' sui Safari meno recenti. */
function rettangoloTondo(ctx: Ctx, x: number, y: number, l: number, a: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + l, y, x + l, y + a, r);
  ctx.arcTo(x + l, y + a, x, y + a, r);
  ctx.arcTo(x, y + a, x, y, r);
  ctx.arcTo(x, y, x + l, y, r);
  ctx.closePath();
}

/** letterSpacing sul canvas non c'e' ovunque: le lettere si mettono a mano. */
function testoSpaziato(ctx: Ctx, testo: string, x: number, y: number, spazio: number) {
  for (const lettera of testo) {
    ctx.fillText(lettera, x, y);
    x += ctx.measureText(lettera).width + spazio;
  }
}

/** A capo per parole; le parole piu' larghe della riga si spezzano. */
function righeTitolo(ctx: Ctx, titolo: string, larghezza: number, massimo: number) {
  const entra = (s: string) => ctx.measureText(s).width <= larghezza;
  const righe: string[] = [];
  let riga = "";
  // Si va a capo sugli spazi normali: quelli non divisibili tengono insieme.
  for (let parola of titolo.trim().split(/[ \t\n]+/)) {
    const insieme = riga ? `${riga} ${parola}` : parola;
    if (entra(insieme)) {
      riga = insieme;
      continue;
    }
    if (riga) righe.push(riga);
    while (!entra(parola) && parola.length > 1) {
      let n = parola.length - 1;
      while (n > 1 && !entra(parola.slice(0, n))) n--;
      righe.push(parola.slice(0, n));
      parola = parola.slice(n);
    }
    riga = parola;
  }
  if (riga) righe.push(riga);
  if (righe.length <= massimo) return righe;

  let ultima = righe[massimo - 1];
  while (ultima && !entra(`${ultima}…`)) {
    ultima = ultima.slice(0, -1).trimEnd();
  }
  return [...righe.slice(0, massimo - 1), `${ultima}…`];
}

/** Logo e testi non si muovono: si disegnano una volta sola. */
function stratoFisso(dati: DatiStoria, r: Risorse) {
  const [c, ctx] = tela(LARGHEZZA, ALTEZZA);
  ctx.scale(SCALA, SCALA);
  ctx.textBaseline = "top";
  ctx.shadowColor = "rgba(20, 22, 25, 0.9)";
  ctx.shadowBlur = 8 * SCALA;

  ctx.drawImage(r.logo, MARGINE, ALTO, 26, 26);
  ctx.fillStyle = "#e5e8eb";
  ctx.font = `800 13px ${r.archivo}`;
  testoSpaziato(ctx, "LIVELLO ZERO", MARGINE + 34, ALTO + 7, 13 * 0.14);

  let y = COPERTINA.y + COPERTINA.a + 14;
  ctx.fillStyle = ROSA;
  ctx.font = `600 11px ${r.archivo}`;
  testoSpaziato(ctx, dati.sezione.toUpperCase(), MARGINE, y, 0.6);
  y += 19;

  ctx.fillStyle = "#ffffff";
  ctx.font = `800 26px ${r.archivo}`;
  const interlinea = 26 * 1.12;
  for (const riga of righeTitolo(ctx, dati.titolo, L - MARGINE * 2, 5)) {
    ctx.fillText(riga, MARGINE, y + 1);
    y += interlinea;
  }
  y += 8;

  if (dati.categoria === "recensioni" && dati.voto) {
    const etichetta = `${dati.lingua === "it" ? "VOTO" : "SCORE"} ${dati.voto}/10`;
    ctx.font = `800 14px ${r.archivo}`;
    const larghezza = ctx.measureText(etichetta).width + 20;
    ctx.save();
    ctx.shadowBlur = 0;
    ctx.fillStyle = ROSA;
    rettangoloTondo(ctx, MARGINE, y, larghezza, 26, 5);
    ctx.fill();
    ctx.fillStyle = FONDO;
    ctx.textBaseline = "middle";
    ctx.fillText(etichetta, MARGINE + 10, y + 14);
    ctx.restore();
  } else {
    const minuti =
      dati.lingua === "it" ? `${dati.minuti} min di lettura` : `${dati.minuti} min read`;
    ctx.fillStyle = "#98a2ab";
    ctx.font = `400 11px ${r.mono}`;
    ctx.fillText(
      dati.minuti ? `${dati.data} · ${minuti}` : dati.data,
      MARGINE,
      y + 4
    );
  }

  ctx.fillStyle = "#e5e8eb";
  ctx.font = `600 13px ${r.archivo}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "bottom";
  ctx.fillText(
    dati.lingua === "it" ? "Leggi su livellozero.games" : "Read on livellozero.games",
    L / 2,
    BASSO
  );
  return c;
}

function griglia(ctx: Ctx, t: number) {
  // Una cella ogni DURATA secondi.
  const scorre = (t / DURATA) * 24;
  ctx.strokeStyle = "rgba(255, 255, 255, 0.045)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = scorre - 24; x <= L; x += 24) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, A);
  }
  for (let y = scorre - 24; y <= A; y += 24) {
    ctx.moveTo(0, y);
    ctx.lineTo(L, y);
  }
  ctx.stroke();
}

function pavimento(ctx: Ctx, t: number, forza: number) {
  const alto = A - ORIZZONTE;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, ORIZZONTE, L, alto);
  ctx.clip();
  ctx.strokeStyle = rosa(0.45 * forza);
  ctx.lineWidth = 1;

  ctx.beginPath();
  for (let i = -16; i <= 16; i++) {
    ctx.moveTo(L / 2 + i * 5, ORIZZONTE);
    ctx.lineTo(L / 2 + i * 75, A);
  }
  ctx.stroke();

  // Linee a distanza costante sul terreno: sullo schermo vanno come 1/distanza.
  // La fase le porta avanti, verso chi guarda, due linee al secondo.
  const fase = parte(t * 2);
  for (let k = 0; k < 40; k++) {
    const y = ORIZZONTE + alto / (1 + (k - fase) * 0.32);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(L, y);
    ctx.stroke();
  }
  ctx.restore();
}

function bagliore(ctx: Ctx, t: number, forza: number) {
  const alfa = (0.32 + 0.1 * onda(t, 2)) * forza;
  ctx.save();
  ctx.translate(L / 2, ORIZZONTE);
  ctx.scale(1, 0.32);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 240);
  g.addColorStop(0, rosa(alfa));
  g.addColorStop(1, rosa(0));
  ctx.fillStyle = g;
  ctx.fillRect(-240, -240, 480, 480);
  ctx.restore();
}

function sole(ctx: Ctx, t: number) {
  const raggio = 112;
  const cima = ORIZZONTE - raggio;
  ctx.save();
  ctx.beginPath();
  ctx.arc(L / 2, ORIZZONTE, raggio, Math.PI, Math.PI * 2);
  ctx.clip();
  const g = ctx.createLinearGradient(0, cima, 0, ORIZZONTE);
  g.addColorStop(0, "rgba(255, 196, 110, 0.7)");
  g.addColorStop(1, rosa(0.7));
  ctx.fillStyle = g;
  // Righe che scendono; i vuoti si allargano verso l'orizzonte.
  const passo = 12;
  const fase = parte(t * 0.8) * passo;
  for (let y = cima - passo + fase; y < ORIZZONTE; y += passo) {
    const vuoto = 1 + 6 * Math.max(0, (y - cima) / raggio);
    ctx.fillRect(0, y, L, passo - vuoto);
  }
  ctx.restore();
}

function numero(ctx: Ctx, t: number, testo: string, font: string) {
  ctx.save();
  ctx.translate(262, 396 + 8 * onda(t, 3));
  ctx.rotate(0.07 * onda(t, 2));
  ctx.font = `800 230px ${font}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.strokeStyle = rosa(0.5);
  ctx.lineWidth = 2;
  ctx.strokeText(testo, 0, 0);
  ctx.restore();
}

/** Il numero della classifica preso dal titolo ("top 5", "i miei 3"), o 1. */
function numeroDelTitolo(titolo: string) {
  const trovato =
    titolo.match(/\btop\s*(\d{1,3})\b/i) ?? titolo.match(/\b(\d{1,2})\b/);
  return trovato ? trovato[1] : "1";
}

function fascia(ctx: Ctx, t: number) {
  const alta = 190;
  const y = -alta + parte((t / DURATA) * 2) * (A + alta);
  const g = ctx.createLinearGradient(0, y, 0, y + alta);
  g.addColorStop(0, "rgba(255, 255, 255, 0)");
  g.addColorStop(0.5, "rgba(255, 190, 232, 0.13)");
  g.addColorStop(1, "rgba(255, 255, 255, 0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, y, L, alta);
}

/** Posizione, lato, giri in DURATA secondi e partenza degli otto pixel. */
const PIXEL = [
  [30, 3, 1, 0.05],
  [78, 2, 2, 0.62],
  [121, 4, 1, 0.38],
  [166, 2, 1, 0.81],
  [214, 3, 2, 0.17],
  [255, 2, 1, 0.55],
  [301, 4, 1, 0.9],
  [338, 3, 2, 0.31],
];

function pixel(ctx: Ctx, t: number, scendono: boolean) {
  for (const [x, lato, giri, partenza] of PIXEL) {
    const p = parte((t / DURATA) * giri + partenza);
    const y = scendono ? p * A : A - p * A;
    // Sfumano alle estremita', cosi' non compaiono di colpo.
    ctx.fillStyle = rosa(0.8 * Math.sin(p * Math.PI));
    ctx.fillRect(x, y, lato, lato);
  }
}

/**
 * La copertina che galleggia. Il canvas 2D non ha il 3D: l'immagine si
 * proietta a strisce verticali, ciascuna con la sua altezza.
 */
function copertina(ctx: Ctx, t: number, off: [HTMLCanvasElement, Ctx], img: HTMLImageElement | null) {
  const [tavola, c] = off;
  const { x, y, l, a, r } = COPERTINA;

  c.setTransform(SCALA, 0, 0, SCALA, 0, 0);
  c.clearRect(0, 0, l, a);
  c.save();
  rettangoloTondo(c, 0, 0, l, a, r);
  c.clip();
  c.fillStyle = "#2a2f35";
  c.fillRect(0, 0, l, a);
  if (img) {
    // Come object-fit: cover.
    const k = Math.max(l / img.naturalWidth, a / img.naturalHeight);
    const il = img.naturalWidth * k;
    const ia = img.naturalHeight * k;
    c.drawImage(img, (l - il) / 2, (a - ia) / 2, il, ia);
  }
  // Il riflesso passa nella prima parte di ogni mezzo giro, poi aspetta.
  const passa = parte((t / DURATA) * 2) / 0.45;
  if (passa < 1) {
    c.translate(-120 + passa * (l + 240), a / 2);
    c.rotate(0.35);
    const g = c.createLinearGradient(-45, 0, 45, 0);
    g.addColorStop(0, "rgba(255, 255, 255, 0)");
    g.addColorStop(0.5, "rgba(255, 255, 255, 0.28)");
    g.addColorStop(1, "rgba(255, 255, 255, 0)");
    c.fillStyle = g;
    c.fillRect(-45, -a, 90, a * 2);
  }
  c.restore();

  const angolo = 0.13 * onda(t, 2);
  const fuoco = 700;
  const strisce = 104;
  const proietta = (u: number) => {
    const s = fuoco / (fuoco + u * Math.sin(angolo));
    return { x: u * Math.cos(angolo) * s, s };
  };
  ctx.save();
  ctx.translate(x + l / 2, y + a / 2 + 4 * onda(t, 3));
  ctx.rotate(0.012 * onda(t, 1));
  for (let i = 0; i < strisce; i++) {
    const u = -l / 2 + (i * l) / strisce;
    const da = proietta(u);
    const fino = proietta(u + l / strisce);
    const altezza = a * ((da.s + fino.s) / 2);
    // Un filo di sovrapposizione chiude le fessure fra una striscia e l'altra.
    const larghezza = fino.x - da.x + (i < strisce - 1 ? 0.4 : 0);
    ctx.drawImage(
      tavola,
      (i * tavola.width) / strisce,
      0,
      tavola.width / strisce,
      tavola.height,
      da.x,
      -altezza / 2,
      larghezza,
      altezza
    );
  }
  ctx.restore();
}

/** Prepara cio' che non cambia e restituisce il disegno di un istante t. */
export function preparaStoria(ctx: Ctx, dati: DatiStoria, r: Risorse) {
  const fisso = stratoFisso(dati, r);
  const off = tela(COPERTINA.l * SCALA, COPERTINA.a * SCALA);
  const cifra = numeroDelTitolo(dati.titolo);
  const riflessioni = dati.categoria === "riflessioni";

  return (secondi: number) => {
    const t = secondi % DURATA;
    const forza = riflessioni ? 0.5 : 1;
    ctx.setTransform(SCALA, 0, 0, SCALA, 0, 0);
    ctx.fillStyle = FONDO;
    ctx.fillRect(0, 0, L, A);
    griglia(ctx, t);
    if (dati.categoria === "approfondimenti") fascia(ctx, t);
    if (dati.categoria === "consigli") sole(ctx, t);
    bagliore(ctx, t, forza);
    pavimento(ctx, t, forza);
    if (dati.categoria === "classifiche") numero(ctx, t, cifra, r.archivo);
    pixel(ctx, t, riflessioni);
    copertina(ctx, t, off, r.copertina);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(fisso, 0, 0);
  };
}
