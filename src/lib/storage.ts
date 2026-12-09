import { getCloudflareContext } from "@opennextjs/cloudflare";

/**
 * Arquivos de mídia no Cloudflare R2 (binding MIDIA no wrangler.jsonc).
 * - Na Cloudflare: o bucket de verdade.
 * - No `npm run dev`: um R2 local simulado pelo wrangler (fica em .wrangler/state), sem conta.
 * - Sem o binding (ex.: `next start` puro): devolve null e quem chama usa o banco, como antes.
 */
type Objeto = { body: ReadableStream; size: number; httpMetadata?: { contentType?: string } };
type Bucket = {
  put(chave: string, dados: ArrayBuffer | Uint8Array, opcoes?: { httpMetadata?: { contentType?: string } }): Promise<unknown>;
  get(chave: string): Promise<Objeto | null>;
  delete(chave: string): Promise<void>;
};

export function bucketMidia(): Bucket | null {
  try {
    return ((getCloudflareContext().env as unknown as Record<string, unknown>).MIDIA as Bucket | undefined) ?? null;
  } catch {
    return null; // fora do Worker e sem o ambiente de desenvolvimento da Cloudflare
  }
}

/** Chave da foto de atleta no bucket. O id é da tabela Imagem; o conteúdo de um id nunca muda. */
export const chaveImagem = (id: string) => `imagens/${id}`;
