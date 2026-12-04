import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";
import type { NextConfig } from "next";
import { securityHeaders } from "./src/security/headers";

const config: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false, // não anuncia a tecnologia do servidor
  // Envio de fotos no painel: o navegador já reduz cada foto antes (~1 MB), mas o padrão do Next é 1 MB.
  // O servidor ainda recusa arquivos acima de 8 MB (lib/imagem-processor.ts).
  experimental: { serverActions: { bodySizeLimit: "10mb" } },
  // Cloudflare: o OpenNext ajusta o cliente do Prisma no build, então ele fica fora do pacote do Next
  serverExternalPackages: ["@prisma/client", ".prisma/client"],
  async headers() {
    return [{ source: "/:path*", headers: [...securityHeaders] }];
  },
};

export default config;

// Deixa o `npm run dev` enxergar os recursos da Cloudflare (wrangler.jsonc) como no Worker
initOpenNextCloudflareForDev();
