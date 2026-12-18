import { getCloudflareContext } from "@opennextjs/cloudflare";

/**
 * Cache na borda da Cloudflare (Cache API) para fotos e vídeos do R2: o arquivo é lido do R2 uma vez por
 * datacenter e as visitas seguintes saem da cópia, sem gastar leitura do R2.
 * - Pedido de trecho (Range) sai da cópia inteira como 206: a própria Cloudflare recorta.
 * - A cópia vale 1 dia: foto ou vídeo excluído no painel some da borda em até 1 dia.
 * - Fora do Worker (npm run dev) não existe caches.default: nada é guardado e tudo segue como antes.
 * Obs.: a Cloudflare só garante o Cache API em domínio próprio; no workers.dev pode não guardar nada.
 */
type CacheBorda = { match(req: Request): Promise<Response | undefined>; put(req: Request, res: Response): Promise<void> };

const DURACAO_NA_BORDA = "public, max-age=86400";

function cacheBorda(): CacheBorda | null {
  return (globalThis as { caches?: { default?: CacheBorda } }).caches?.default ?? null;
}

/** Chave = só o endereço (sem cookies). Na busca, o Range vai junto para a Cloudflare devolver o trecho. */
function chave(req: Request, comRange: boolean): Request {
  const range = req.headers.get("range");
  return new Request(req.url, { headers: comRange && range ? { range } : {} });
}

export async function daBorda(req: Request): Promise<Response | null> {
  const cache = cacheBorda();
  if (!cache) return null;
  try {
    const achado = await cache.match(chave(req, true));
    // Cópia com cabeçalhos editáveis (os do cache são imutáveis e o Next pode mexer neles)
    return achado ? new Response(achado.body, achado) : null;
  } catch (erro) {
    console.error("[cache-borda] falha ao ler", erro);
    return null;
  }
}

/**
 * Guarda o arquivo inteiro na borda depois de responder (não atrasa o visitante).
 * `inteiro` devolve a resposta 200 completa, com Content-Length.
 * Vídeo: só no primeiro pedido do player (sem Range ou "bytes=0-"), para os trechos seguintes não
 * lerem o arquivo inteiro do R2 de novo.
 */
export function guardarNaBorda(req: Request, inteiro: () => Promise<Response | null>): void {
  const cache = cacheBorda();
  if (!cache) return;
  const range = req.headers.get("range");
  if (range && !/^bytes=0-/.test(range)) return;

  const tarefa = (async () => {
    const resposta = await inteiro();
    if (!resposta?.ok) return;
    const copia = new Response(resposta.body, resposta);
    copia.headers.set("Cache-Control", DURACAO_NA_BORDA);
    await cache.put(chave(req, false), copia);
  })().catch((erro) => console.error("[cache-borda] falha ao guardar", erro));

  try {
    getCloudflareContext().ctx.waitUntil(tarefa);
  } catch {
    // sem contexto da Cloudflare: a tarefa segue sozinha
  }
}
