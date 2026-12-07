import type { Lingua } from "@/lib/lingue";
import type { Categoria } from "@/lib/sezioni";

export type Formato = "storia" | "reel";

export type DatiStoria = {
  lingua: Lingua;
  formato: Formato;
  categoria: Categoria;
  sezione: string;
  titolo: string;
  sommario: string;
  copertina: string | null;
  /** Punto focale della copertina, 0–100 come in Payload; null = centro. */
  fuocoX: number | null;
  fuocoY: number | null;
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
export const FPS = 30;
/**
 * Storia corta e ferma. Reel in tre scene: copertina e titolo, sommario,
 * invito al link in bio; poi la chiusura riporta al primo fotogramma.
 */
export const DURATE: Record<Formato, number> = { storia: 8, reel: 16 };
/** Inizio delle scene del Reel dopo la prima, in secondi. */
const SCENA_SOMMARIO = 8.5;
const SCENA_INVITO = 13.5;
/** Tra una parola del titolo e la successiva; tutto il titolo entra in 1,8 s. */
const PASSO_PAROLE = 0.12;
const TITOLO_MASSIMO = 1.8;

/** Un colore per sezione: griglia, pavimento, bagliore, pixel, etichetta, voto. */
const COLORI: Record<Categoria, string> = {
  recensioni: "#ff3dbe",
  consigli: "#3dd6ff",
  classifiche: "#ffb23d",
  riflessioni: "#a98bff",
  approfondimenti: "#3ddc97",
};

const FONDO = "#22262a";
const ORIZZONTE = 430;
const MARGINE = 24;

/**
 * Impaginazione per formato. Nei Reel descrizione e pulsanti coprono il basso
 * e il lato destro: testo piu' piccolo, colonna piu' stretta, niente sotto y 520.
 */
const IMPAGINAZIONE = {
  storia: { logoY: 76, cardY: 114, colonna: L - MARGINE * 2, titolo: 26 },
  reel: { logoY: 64, cardY: 106, colonna: 280, titolo: 23 },
};
const CARD = { x: MARGINE, l: 312, a: 176, r: 8 };

type Ctx = CanvasRenderingContext2D;

const fissa = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const morbido = (x: number) => {
  x = fissa(x);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
};
const tra = (a: number, b: number, k: number) => a + (b - a) * k;
const parte = (n: number) => n - Math.floor(n);

function colore(hex: string, alfa: number) {
  const n = Number.parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alfa})`;
}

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
  r = Math.max(0, Math.min(r, l / 2, a / 2));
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

/** Il numero della classifica preso dal titolo ("top 5", "i miei 3"), o 1. */
function numeroDelTitolo(titolo: string) {
  const trovato =
    titolo.match(/\btop\s*(\d{1,3})\b/i) ?? titolo.match(/\b(\d{1,2})\b/);
  return trovato ? trovato[1] : "1";
}

/** Il voto come numero, piu' come riscriverlo con il separatore della lingua. */
function leggiNumeroVoto(voto: string, lingua: Lingua) {
  const valore = Number.parseFloat(voto.replace(",", "."));
  const decimali = /[.,]/.test(voto) ? 1 : 0;
  const separatore = lingua === "it" ? "," : ".";
  return {
    valore,
    scrivi: (v: number) => v.toFixed(decimali).replace(".", separatore),
  };
}

/** Prepara cio' che non cambia e restituisce il disegno di un istante t. */
export function preparaStoria(ctx: Ctx, dati: DatiStoria, r: Risorse) {
  const reel = dati.formato === "reel";
  const durata = DURATE[dati.formato];
  const imp = IMPAGINAZIONE[dati.formato];
  const accento = COLORI[dati.categoria];
  const riflessioni = dati.categoria === "riflessioni";
  const classifica = dati.categoria === "classifiche";
  const cifra = numeroDelTitolo(dati.titolo);
  const fx = (dati.fuocoX ?? 50) / 100;
  const fy = (dati.fuocoY ?? 50) / 100;

  /** Un'onda che chiude il giro nella durata se i cicli sono interi. */
  const onda = (t: number, cicli: number) =>
    Math.sin((t / durata) * cicli * Math.PI * 2);

  // --- Testi: misure fatte una volta sola -----------------------------------
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.font = `800 ${imp.titolo}px ${r.archivo}`;
  const interlinea = imp.titolo * 1.12;
  const yEtichetta = imp.cardY + CARD.a + 14;
  const yTitolo = yEtichetta + 19;
  const spazio = ctx.measureText(" ").width;
  const parole: { testo: string; x: number; y: number }[] = [];
  const righe = righeTitolo(ctx, dati.titolo, imp.colonna, 5);
  righe.forEach((riga, i) => {
    let x = MARGINE;
    for (const p of riga.split(" ")) {
      parole.push({ testo: p, x, y: yTitolo + i * interlinea + 1 });
      x += ctx.measureText(p).width + spazio;
    }
  });
  const yMeta = yTitolo + righe.length * interlinea + 8;
  const voto =
    dati.categoria === "recensioni" && dati.voto
      ? leggiNumeroVoto(dati.voto, dati.lingua)
      : null;
  const minuti =
    dati.lingua === "it" ? `${dati.minuti} min di lettura` : `${dati.minuti} min read`;
  const meta = dati.minuti ? `${dati.data} · ${minuti}` : dati.data;
  const invito =
    dati.lingua === "it" ? "Leggi su livellozero.games" : "Read on livellozero.games";

  // Tempi del Reel: il titolo parte dopo l'apertura (e nelle classifiche dopo
  // il conto alla rovescia), poi voto o data, poi l'invito.
  const partenza = reel ? (classifica ? 4 : 3) : 0;
  const passoParole = Math.min(PASSO_PAROLE, TITOLO_MASSIMO / Math.max(1, parole.length));
  const dopoTitolo = partenza + parole.length * passoParole + 0.3;

  // Seconda scena del Reel: il sommario, a righe.
  ctx.font = `600 19px ${r.archivo}`;
  const righeSommario = reel ? righeTitolo(ctx, dati.sommario, imp.colonna, 11) : [];
  const etichettaSommario = dati.lingua === "it" ? "IN BREVE" : "IN SHORT";
  const invitoReel =
    dati.lingua === "it"
      ? ["Leggi l'articolo completo", "LINK IN BIO"]
      : ["Read the full article", "LINK IN BIO"];

  // --- Sfondo ----------------------------------------------------------------
  function griglia(t: number) {
    const scorre = parte(t / durata) * 24;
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

  function pavimento(t: number, forza: number) {
    const alto = A - ORIZZONTE;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, ORIZZONTE, L, alto);
    ctx.clip();
    ctx.strokeStyle = colore(accento, 0.45 * forza);
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = -16; i <= 16; i++) {
      ctx.moveTo(L / 2 + i * 5, ORIZZONTE);
      ctx.lineTo(L / 2 + i * 75, A);
    }
    ctx.stroke();
    // Linee a distanza costante sul terreno: sullo schermo vanno come 1/distanza.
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

  function bagliore(t: number, forza: number) {
    const alfa = (0.32 + 0.1 * onda(t, 2)) * forza;
    ctx.save();
    ctx.translate(L / 2, ORIZZONTE);
    ctx.scale(1, 0.32);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 240);
    g.addColorStop(0, colore(accento, alfa));
    g.addColorStop(1, colore(accento, 0));
    ctx.fillStyle = g;
    ctx.fillRect(-240, -240, 480, 480);
    ctx.restore();
  }

  /** Notizie: sole a righe dietro l'orizzonte, tenue per non disturbare il titolo. */
  function sole(t: number) {
    const raggio = 92;
    const cima = ORIZZONTE - raggio;
    ctx.save();
    ctx.beginPath();
    ctx.arc(L / 2, ORIZZONTE, raggio, Math.PI, Math.PI * 2);
    ctx.clip();
    const g = ctx.createLinearGradient(0, cima, 0, ORIZZONTE);
    g.addColorStop(0, colore(accento, 0.32));
    g.addColorStop(1, colore(accento, 0.12));
    ctx.fillStyle = g;
    const passo = 12;
    // Un numero intero di passi nella durata: il video riparte senza scatti.
    const fase = parte((t / durata) * Math.round(durata * 0.8)) * passo;
    for (let y = cima - passo + fase; y < ORIZZONTE; y += passo) {
      const vuoto = 1 + 6 * Math.max(0, (y - cima) / raggio);
      ctx.fillRect(0, y, L, passo - vuoto);
    }
    ctx.restore();
  }

  function numero(t: number) {
    ctx.save();
    ctx.translate(262, 396 + 8 * onda(t, 3));
    ctx.rotate(0.07 * onda(t, 2));
    ctx.font = `800 230px ${r.archivo}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.strokeStyle = colore(accento, 0.5);
    ctx.lineWidth = 2;
    ctx.strokeText(cifra, 0, 0);
    ctx.restore();
  }

  /** Approfondimenti: una fascia di luce che scorre dall'alto. */
  function fascia(t: number) {
    const alta = 190;
    const y = -alta + parte((t / durata) * 2) * (A + alta);
    const g = ctx.createLinearGradient(0, y, 0, y + alta);
    g.addColorStop(0, colore(accento, 0));
    g.addColorStop(0.5, colore(accento, 0.13));
    g.addColorStop(1, colore(accento, 0));
    ctx.fillStyle = g;
    ctx.fillRect(0, y, L, alta);
  }

  /** Posizione, lato, giri nella durata e partenza degli otto pixel. */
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

  function pixel(t: number) {
    for (const [x, lato, giri, inizio] of PIXEL) {
      const p = parte((t / durata) * giri + inizio);
      const y = riflessioni ? p * A : A - p * A;
      ctx.fillStyle = colore(accento, 0.8 * Math.sin(p * Math.PI));
      ctx.fillRect(x, y, lato, lato);
    }
  }

  // --- Copertina -------------------------------------------------------------
  const [tavola, c] = tela(CARD.l * SCALA, CARD.a * SCALA);

  /** L'immagine come object-fit: cover, centrata sul punto focale. */
  function riempi(cc: Ctx, x: number, y: number, l: number, a: number) {
    const img = r.copertina;
    if (!img) return;
    const k = Math.max(l / img.naturalWidth, a / img.naturalHeight);
    const il = img.naturalWidth * k;
    const ia = img.naturalHeight * k;
    const ox = fissa(l / 2 - il * fx, l - il, 0);
    const oy = fissa(a / 2 - ia * fy, a - ia, 0);
    cc.drawImage(img, x + ox, y + oy, il, ia);
  }

  /** La card che galleggia. Il canvas 2D non ha il 3D: si proietta a strisce. */
  function card(t: number, vita: number) {
    const { l, a, r: raggio } = CARD;
    const y0 = imp.cardY;
    c.setTransform(SCALA, 0, 0, SCALA, 0, 0);
    c.clearRect(0, 0, l, a);
    c.save();
    rettangoloTondo(c, 0, 0, l, a, raggio);
    c.clip();
    c.fillStyle = "#2a2f35";
    c.fillRect(0, 0, l, a);
    riempi(c, 0, 0, l, a);
    const passa = parte((t / durata) * 2) / 0.45;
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

    // vita: 0 = ferma e dritta (per agganciarsi all'apertura del Reel), 1 = viva.
    const angolo = 0.13 * onda(t, 2) * vita;
    const fuoco = 700;
    const strisce = 104;
    const proietta = (u: number) => {
      const s = fuoco / (fuoco + u * Math.sin(angolo));
      return { x: u * Math.cos(angolo) * s, s };
    };
    ctx.save();
    ctx.translate(CARD.x + l / 2, y0 + a / 2 + 4 * onda(t, 3) * vita);
    ctx.rotate(0.012 * onda(t, 1) * vita);
    for (let i = 0; i < strisce; i++) {
      const u = -l / 2 + (i * l) / strisce;
      const da = proietta(u);
      const fino = proietta(u + l / strisce);
      const altezza = a * ((da.s + fino.s) / 2);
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

  /** Apertura e chiusura del Reel: la copertina tra tutto schermo e card. */
  function copertinaInVolo(k: number) {
    const { l, a } = CARD;
    const pienaA = A * 1.35;
    const pienaL = (pienaA * l) / a;
    const w = tra(pienaL, l, k);
    const h = tra(pienaA, a, k);
    // A tutto schermo la copertina copre sempre la tela, qualunque sia il punto focale.
    const x = tra(fissa(L / 2 - pienaL * fx, L - pienaL, 0), CARD.x, k);
    const y = tra(fissa(A / 2 - pienaA * fy, A - pienaA, 0), imp.cardY, k);
    ctx.save();
    rettangoloTondo(ctx, x, y, w, h, tra(0, CARD.r, k));
    ctx.clip();
    ctx.fillStyle = "#2a2f35";
    ctx.fillRect(x, y, w, h);
    riempi(ctx, x, y, w, h);
    ctx.restore();
  }

  // --- Testi -----------------------------------------------------------------
  function testi(t: number, uscita: number) {
    const vis = (da: number, lungo: number) =>
      reel ? fissa((t - da) / lungo) * (1 - uscita) : 1;
    ctx.save();
    ctx.textBaseline = "top";
    ctx.shadowColor = "rgba(20, 22, 25, 0.9)";
    ctx.shadowBlur = 8 * SCALA;

    ctx.globalAlpha = vis(partenza - 0.3, 0.4);
    ctx.fillStyle = accento;
    ctx.font = `600 11px ${r.archivo}`;
    testoSpaziato(ctx, dati.sezione.toUpperCase(), MARGINE, yEtichetta, 0.6);

    ctx.fillStyle = "#ffffff";
    ctx.font = `800 ${imp.titolo}px ${r.archivo}`;
    parole.forEach((p, i) => {
      const a = vis(partenza + i * passoParole, 0.25);
      if (a <= 0) return;
      ctx.globalAlpha = a;
      ctx.fillText(p.testo, p.x, p.y + (1 - a) * 10);
    });

    ctx.globalAlpha = vis(dopoTitolo, 0.3);
    if (voto) {
      // Il voto e' sempre quello vero: niente numeri che salgono, entra con
      // un piccolo scatto (solo nel Reel) e resta fermo.
      const etichetta = `${dati.lingua === "it" ? "VOTO" : "SCORE"} ${voto.scrivi(voto.valore)}/10`;
      ctx.font = `800 14px ${r.archivo}`;
      const larghezza = ctx.measureText(etichetta).width + 20;
      const k = reel ? fissa((t - dopoTitolo) / 0.35) : 1;
      // Da 0,6 a 1 passando un po' oltre (1,08), poi assestamento.
      const scala = k < 1 ? 0.6 + 0.48 * morbido(k) - 0.08 * Math.max(0, (k - 0.7) / 0.3) : 1;
      ctx.save();
      ctx.translate(MARGINE, yMeta + 13);
      ctx.scale(scala, scala);
      ctx.shadowBlur = 0;
      ctx.fillStyle = accento;
      rettangoloTondo(ctx, 0, -13, larghezza, 26, 5);
      ctx.fill();
      ctx.fillStyle = FONDO;
      ctx.textBaseline = "middle";
      ctx.fillText(etichetta, 10, 1);
      ctx.restore();
    } else {
      ctx.fillStyle = "#98a2ab";
      ctx.font = `400 11px ${r.mono}`;
      ctx.fillText(meta, MARGINE, yMeta + 4);
    }

    // Nel Reel l'invito ha una scena sua.
    if (!reel) {
      ctx.globalAlpha = 1;
      ctx.fillStyle = "#e5e8eb";
      ctx.font = `600 13px ${r.archivo}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "bottom";
      ctx.fillText(invito, L / 2, A - 112);
    }
    ctx.restore();
  }

  /** Reel, seconda scena: il sommario entra una riga alla volta. */
  function sommario(t: number) {
    const uscita = fissa((t - SCENA_INVITO + 0.4) / 0.4);
    if (t < SCENA_SOMMARIO || uscita >= 1) return;
    const y0 = imp.logoY + 66;
    ctx.save();
    ctx.textBaseline = "top";
    ctx.globalAlpha = fissa((t - SCENA_SOMMARIO - 0.2) / 0.4) * (1 - uscita);
    ctx.fillStyle = accento;
    ctx.font = `600 11px ${r.archivo}`;
    testoSpaziato(ctx, etichettaSommario, MARGINE, y0, 0.6);
    ctx.fillStyle = colore(accento, 1);
    ctx.fillRect(MARGINE, y0 + 18, 28, 2);
    ctx.fillStyle = "#ffffff";
    ctx.font = `600 19px ${r.archivo}`;
    righeSommario.forEach((riga, i) => {
      const a = fissa((t - SCENA_SOMMARIO - 0.5 - i * 0.3) / 0.35) * (1 - uscita);
      if (a <= 0) return;
      ctx.globalAlpha = a;
      ctx.fillText(riga, MARGINE + (1 - a) * 8, y0 + 34 + i * 27);
    });
    ctx.restore();
  }

  /** Reel, terza scena: dove si legge l'articolo. */
  function invitoFinale(t: number, chiusura: number) {
    const a = fissa((t - SCENA_INVITO) / 0.4) * (1 - chiusura);
    if (a <= 0) return;
    const sale = morbido((t - SCENA_INVITO) / 0.6);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#e5e8eb";
    ctx.font = `800 22px ${r.archivo}`;
    ctx.fillText(invitoReel[0], L / 2, 250 + (1 - sale) * 12);
    ctx.font = `800 46px ${r.archivo}`;
    const pulsa = 1 + 0.03 * Math.sin((t - SCENA_INVITO) * Math.PI * 2);
    ctx.translate(L / 2, 306 + (1 - sale) * 18);
    ctx.scale(pulsa, pulsa);
    ctx.shadowColor = colore(accento, 0.8);
    ctx.shadowBlur = 14 * SCALA;
    ctx.fillStyle = accento;
    ctx.fillText(invitoReel[1], 0, 0);
    ctx.restore();
    ctx.save();
    ctx.globalAlpha = a;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#98a2ab";
    ctx.font = `400 12px ${r.mono}`;
    ctx.fillText("livellozero.games", L / 2, 352);
    ctx.restore();
  }

  /** Classifiche, solo nel Reel: 3, 2, 1 prima del titolo. */
  function contoAllaRovescia(t: number) {
    const dentro = t - 3;
    if (dentro < 0 || dentro >= 1) return;
    const passo = 1 / 3;
    const n = 3 - Math.floor(dentro / passo);
    const p = parte(dentro / passo);
    ctx.save();
    ctx.globalAlpha = 1 - p;
    ctx.translate(L / 2, 400);
    ctx.scale(1 + p * 0.25, 1 + p * 0.25);
    ctx.font = `800 200px ${r.archivo}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.strokeStyle = accento;
    ctx.lineWidth = 3;
    ctx.strokeText(String(n), 0, 0);
    ctx.restore();
  }

  // --- Un istante --------------------------------------------------------------
  return (secondi: number) => {
    const t = secondi % durata;
    // Reel: 0–3,2 s la copertina arretra fino alla card; negli ultimi 0,8 s
    // rientra, cosi' l'ultimo fotogramma coincide con il primo.
    const chiusura = reel ? morbido((t - (durata - 0.8)) / 0.8) : 0;
    const k = reel ? fissa(morbido((t - 0.2) / 3) - chiusura) : 1;
    const scena = reel ? fissa((t - 1.6) / 1.2) * (1 - chiusura) : 1;
    const vita = reel ? fissa((t - 3.2) / 1) : 1;
    // Reel: card e titolo escono quando arriva il sommario.
    const uscita = reel ? fissa((t - SCENA_SOMMARIO) / 0.5) : 0;
    const forza = riflessioni ? 0.5 : 1;

    ctx.setTransform(SCALA, 0, 0, SCALA, 0, 0);
    ctx.globalAlpha = 1;
    ctx.fillStyle = FONDO;
    ctx.fillRect(0, 0, L, A);

    ctx.globalAlpha = scena;
    griglia(t);
    if (dati.categoria === "approfondimenti") fascia(t);
    if (dati.categoria === "consigli") sole(t);
    bagliore(t, forza);
    pavimento(t, forza);
    if (classifica) {
      ctx.globalAlpha = scena * (reel ? fissa((t - 4) / 0.5) * (1 - uscita) : 1);
      numero(t);
      ctx.globalAlpha = scena;
    }
    pixel(t);
    ctx.drawImage(r.logo, MARGINE, imp.logoY, 26, 26);
    ctx.fillStyle = "#e5e8eb";
    ctx.font = `800 13px ${r.archivo}`;
    ctx.textBaseline = "top";
    testoSpaziato(ctx, "LIVELLO ZERO", MARGINE + 34, imp.logoY + 7, 13 * 0.14);
    ctx.globalAlpha = 1;

    if (chiusura > 0) {
      // La copertina compare dove stava la card e torna a tutto schermo.
      ctx.globalAlpha = fissa(chiusura * 4);
      copertinaInVolo(k);
      ctx.globalAlpha = 1;
    } else if (k < 1) {
      copertinaInVolo(k);
    } else if (uscita < 1) {
      ctx.globalAlpha = 1 - uscita;
      card(t, vita);
      ctx.globalAlpha = 1;
    }

    if (reel && classifica) contoAllaRovescia(t);
    if (uscita < 1) testi(t, uscita);
    if (reel) {
      sommario(t);
      invitoFinale(t, chiusura);
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  };
}
