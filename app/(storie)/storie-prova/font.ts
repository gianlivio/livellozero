import localFont from "next/font/local";

// Gli stessi file del sito (app/fonts), senza scaricare nulla da Google in build.
export const archivo = localFont({
  src: [
    { path: "../../fonts/archivo-latin-600-normal.woff2", weight: "600", style: "normal" },
    { path: "../../fonts/archivo-latin-800-normal.woff2", weight: "800", style: "normal" },
  ],
  display: "swap",
});

export const plexMono = localFont({
  src: [{ path: "../../fonts/ibm-plex-mono-latin-400-normal.woff2", weight: "400", style: "normal" }],
  display: "swap",
});
