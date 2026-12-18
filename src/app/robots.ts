import type { MetadataRoute } from "next";

const BASE = process.env.APP_URL ?? "http://localhost:3000";

/** Área administrativa e API fora dos buscadores, menos fotos e vídeos (aparecem no Google Imagens). O login não aparece aqui: o robots.txt é público e entregaria o endereço. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: ["/", "/api/imagens/", "/api/videos/"], disallow: ["/admin", "/api/"] },
    sitemap: `${BASE}/sitemap.xml`,
  };
}
