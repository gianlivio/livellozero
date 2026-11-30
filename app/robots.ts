import type { MetadataRoute } from "next";
import { baseSito } from "@/lib/sito";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      // /api/media/file/ e' piu' specifica di /api: le immagini restano leggibili.
      allow: ["/", "/api/media/file/"],
      disallow: ["/admin", "/api", "/cerca", "/en/search", "/storie-prova"],
    },
    sitemap: new URL("/sitemap.xml", baseSito).toString(),
  };
}
