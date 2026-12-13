import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { getPayload } from "payload";
import config from "@/payload.config";
import {
  articoloPerSlug,
  dataLeggibile,
  nomeCategoria,
  slugGemello,
} from "@/lib/articoli";
import type { Lingua } from "@/lib/lingue";
import { urlArticolo } from "@/lib/sito";
import Storia from "./Storia";
import type { Formato } from "./disegna";
import { leggiVoto } from "@/lib/voto";
import stili from "./storie.module.css";

type Parametri = Record<string, string | string[] | undefined>;

/** Solo chi e' entrato nel pannello: per tutti gli altri la pagina non esiste. */
async function soloUtenti() {
  const payload = await getPayload({ config: await config });
  const { user } = await payload.auth({ headers: await headers() });
  if (!user) notFound();
  return payload;
}

function Avviso({ testo }: { testo: string }) {
  return (
    <main className={stili.pagina}>
      <p>{testo}</p>
      <p className={stili.nota}>
        Indirizzo: /storie-prova?slug=slug-italiano&amp;formato=reel (oppure
        storia)&amp;lingua=it (oppure en)
      </p>
    </main>
  );
}

export default async function PaginaStorieProva({
  searchParams,
}: {
  searchParams: Promise<Parametri>;
}) {
  const payload = await soloUtenti();

  const {
    id,
    slug: slugIndirizzo,
    lingua: richiesta = "it",
    formato: formatoRichiesto = "reel",
  } = await searchParams;
  // Dal pannello arriva l'id dell'articolo: se ne ricava lo slug italiano.
  let slug = typeof slugIndirizzo === "string" ? slugIndirizzo : "";
  if (!slug && typeof id === "string" && id) {
    const doc = await payload
      .findByID({ collection: "articoli", id, locale: "it", depth: 0 })
      .catch(() => null);
    slug = typeof doc?.slug === "string" ? doc.slug : "";
  }
  if (!slug) {
    return <Avviso testo="Manca lo slug italiano dell'articolo." />;
  }
  if (richiesta !== "it" && richiesta !== "en") {
    return <Avviso testo='La lingua deve essere "it" oppure "en".' />;
  }
  const lingua: Lingua = richiesta;
  if (formatoRichiesto !== "reel" && formatoRichiesto !== "storia") {
    return <Avviso testo='Il formato deve essere "reel" oppure "storia".' />;
  }
  const formato: Formato = formatoRichiesto;

  // Lo slug nell'indirizzo e' sempre quello italiano: da li' si risale a quello
  // della lingua chiesta. slugGemello risponde solo per cio' che e' pubblicato,
  // cosi' il link copiato esiste davvero.
  const italiano = await articoloPerSlug(slug, "it");
  if (!italiano) return <Avviso testo="Nessun articolo con questo slug." />;
  const slugLingua = await slugGemello(italiano.id, lingua);
  const articolo =
    slugLingua &&
    (lingua === "it" ? italiano : await articoloPerSlug(slugLingua, lingua));
  if (!articolo) {
    return <Avviso testo={`L'articolo non è pubblicato in questa lingua (${lingua}).`} />;
  }

  // Il voto e' uno solo per tutte le lingue: si legge dal testo italiano.
  const voto = leggiVoto(italiano.corpo);

  return (
    <Storia
      key={`${formato}/${lingua}/${articolo.slug}`}
      url={urlArticolo(articolo.slug, lingua)}
      didascalia={`${articolo.titolo}\n\n${articolo.sommario}\n\n${
        lingua === "it" ? "Articolo completo: link in bio." : "Full article: link in bio."
      }`}
      nomeFile={`${formato}-${articolo.slug.slice(0, 60)}-${lingua}`}
      slugItaliano={slug}
      dati={{
        lingua,
        formato,
        categoria: articolo.categoria,
        sezione: nomeCategoria(articolo.categoria, lingua),
        titolo: articolo.titolo,
        sommario: articolo.sommario,
        copertina: articolo.copertina?.url ?? null,
        fuocoX: articolo.copertina?.fuocoX ?? null,
        fuocoY: articolo.copertina?.fuocoY ?? null,
        minuti: articolo.minuti,
        data: dataLeggibile(articolo.data, lingua),
        voto: voto && lingua === "en" ? voto.replace(",", ".") : voto,
      }}
    />
  );
}
