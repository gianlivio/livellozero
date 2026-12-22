import { postgresAdapter } from "@payloadcms/db-postgres";
import { lexicalEditor } from "@payloadcms/richtext-lexical";
import { vercelBlobStorage } from "@payloadcms/storage-vercel-blob";
import { it } from "@payloadcms/translations/languages/it";
import path from "path";
import { buildConfig } from "payload";
import { fileURLToPath } from "url";
import sharp from "sharp";

import { Utenti } from "./collections/Utenti";
import { Media } from "./collections/Media";
import { Articoli } from "./collections/Articoli";
import { Autori } from "./collections/Autori";
import { ChiSono } from "./globals/ChiSono";
import { Home } from "./globals/Home";
import { Progetto } from "./globals/Progetto";
import { Categorie } from "./globals/Categorie";
import { migrations } from "./migrations";
import { percorsoArticolo } from "./lib/lingue";

const filename = fileURLToPath(import.meta.url);
const dirname = path.dirname(filename);

const indirizzoSito =
  process.env.NEXT_PUBLIC_SITE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : "http://localhost:3000");

export default buildConfig({
  admin: {
    user: Utenti.slug,
    meta: {
      titleSuffix: " — Livello Zero",
    },
    importMap: {
      baseDir: path.resolve(dirname),
    },
    components: {
      beforeDashboard: ["/components/RiquadroSearchConsole#default"],
    },
    livePreview: {
      collections: ["articoli"],
      breakpoints: [
        { name: "desktop", label: "Computer", width: 1440, height: 900 },
        { name: "tablet", label: "Tablet", width: 768, height: 1024 },
        { name: "mobile", label: "Telefono", width: 390, height: 844 },
      ],
      // L'anteprima segue la lingua scelta nel pannello: in inglese apre
      // /en/articles/<slug inglese>, con lo slug di quella lingua.
      url: ({ data, locale }) => {
        const lingua = locale?.code === "en" ? "en" : "it";
        const slug = String(data?.slug ?? "");
        const parametri = new URLSearchParams({
          slug,
          collection: "articoli",
          path: percorsoArticolo(slug, lingua),
          previewSecret: process.env.PREVIEW_SECRET || "",
        });
        return `${indirizzoSito}/next/preview?${parametri.toString()}`;
      },
    },
  },
  collections: [Utenti, Media, Autori, Articoli],
  globals: [ChiSono, Progetto, Categorie, Home],
  // Italiano e inglese. Niente ripiego: un testo inglese che manca resta
  // vuoto, non diventa quello italiano (vedi lib/articoli.ts, opzioniLingua).
  localization: {
    locales: [
      { code: "it", label: "Italiano" },
      { code: "en", label: "English" },
    ],
    defaultLocale: "it",
    fallback: false,
  },
  editor: lexicalEditor(),
  i18n: {
    supportedLanguages: { it },
    fallbackLanguage: "it",
  },
  secret: process.env.PAYLOAD_SECRET || "",
  typescript: {
    outputFile: path.resolve(dirname, "payload-types.ts"),
  },
  db: postgresAdapter({
    push: false,
    pool: {
      connectionString: process.env.DATABASE_URL || "",
    },
    migrationDir: path.resolve(dirname, "migrations"),
    prodMigrations: migrations,
  }),
  sharp,
  plugins: [
    vercelBlobStorage({
      enabled: true,
      collections: {
        media: {
          // Il sito chiede le immagini direttamente a Blob, senza passare dalla
          // funzione di Payload (/api/media/file/...), che costava due volte il
          // traffico su Vercel. Quella rotta resta attiva: i vecchi indirizzi
          // gia' indicizzati e condivisi continuano a rispondere.
          // Senza STORAGE_VERCEL_BLOB_BASE_URL si torna all'indirizzo di Payload.
          generateFileURL: ({ filename, prefix }) => {
            const base = process.env.STORAGE_VERCEL_BLOB_BASE_URL;
            const nome = encodeURIComponent(filename);
            if (!base) return `/api/media/file/${nome}`;
            return `${base.replace(/\/$/, "")}/${prefix ? `${prefix}/` : ""}${nome}`;
          },
        },
      },
      token: process.env.BLOB_READ_WRITE_TOKEN,
      clientUploads: false,
      addRandomSuffix: false,
    }),
  ],
});
