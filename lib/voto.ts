type Nodo = { type?: string; text?: string; children?: Nodo[] };

/** I pezzi di testo di uno stesso blocco si attaccano: il grassetto li spezza. */
function testoPiano(nodo: Nodo): string {
  if (typeof nodo.text === "string") return nodo.text;
  if (nodo.type === "linebreak") return "\n";
  const dentro = (nodo.children ?? []).map(testoPiano).join("");
  return nodo.type === "link" || nodo.type === "autolink" ? dentro : `${dentro}\n`;
}

/** "VOTO FINALE: x/10" o "VOTO: x/10" nel testo. Senza, niente voto. */
export function leggiVoto(corpo: unknown): string | null {
  const radice = (corpo as { root?: Nodo } | null | undefined)?.root;
  if (!radice) return null;
  const trovato = testoPiano(radice).match(
    /\bVOTO(?:[ \t ]+FINALE)?[ \t ]*:[ \t ]*(10|\d(?:[.,]\d)?)[ \t ]*\/[ \t ]*10(?!\d)/i
  );
  return trovato ? trovato[1] : null;
}
