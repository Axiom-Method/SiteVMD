import { getCloudflareContext } from "@opennextjs/cloudflare";
import { db } from "@/lib/db";

/**
 * Arquivos de mídia no Cloudflare R2 (binding MIDIA no wrangler.jsonc).
 * - Na Cloudflare: o bucket de verdade.
 * - No `npm run dev`: um R2 local simulado pelo wrangler (fica em .wrangler/state), sem conta.
 * - Sem o binding (ex.: `next start` puro): devolve null e quem chama usa o banco, como antes.
 */
type Objeto = { body: ReadableStream; size: number; httpMetadata?: { contentType?: string } };
type Bucket = {
  put(chave: string, dados: ArrayBuffer | Uint8Array | ReadableStream, opcoes?: { httpMetadata?: { contentType?: string } }): Promise<unknown>;
  get(chave: string, opcoes?: { range?: { offset: number; length?: number } }): Promise<Objeto | null>;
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

/** Chave do vídeo enviado como arquivo (id da tabela Video). */
export const chaveVideo = (id: string) => `videos/${id}`;

/**
 * Espaço do R2 no plano grátis (10 GB por mês; acima disso a Cloudflare cobra).
 * Só o painel mostra esse uso: a partir de 80% aparece um aviso; a partir de 95% o envio de vídeo é bloqueado.
 */
export const LIMITE_MIDIA_BYTES = 10 * 1024 ** 3;
export type UsoMidia = { bytes: number; fracao: number; nivel: "ok" | "alerta" | "critico" };

export async function usoMidia(): Promise<UsoMidia> {
  // Soma do que está no R2: fotos sem conteúdo no banco + vídeos enviados como arquivo
  const [fotos, videos] = await Promise.all([
    db.imagem.aggregate({ where: { dados: null }, _sum: { tamanho: true } }),
    db.video.aggregate({ where: { origem: "arquivo" }, _sum: { tamanho: true } }),
  ]);
  const bytes = (fotos._sum.tamanho ?? 0) + (videos._sum.tamanho ?? 0);
  const fracao = bytes / LIMITE_MIDIA_BYTES;
  return { bytes, fracao, nivel: fracao >= 0.95 ? "critico" : fracao >= 0.8 ? "alerta" : "ok" };
}
