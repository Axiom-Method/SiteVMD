import { daBorda, guardarNaBorda } from "@/lib/cache-borda";
import { bucketMidia, chaveVideo } from "@/lib/storage";

/**
 * Toca um vídeo enviado pelo painel (arquivo no R2). Aceita pedidos de trecho (Range), que os navegadores
 * usam para começar a tocar antes do fim do download e para pular para outro ponto do vídeo.
 * O conteúdo de um id nunca muda, então o cache é longo. Na borda da Cloudflare fica uma cópia inteira
 * (src/lib/cache-borda.ts), que também atende os pedidos de trecho.
 */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const bucket = bucketMidia();
  if (!bucket || !/^[a-z0-9]{20,32}$/.test(id)) return new Response(null, { status: 404 });

  const cabecalhos = {
    "Cache-Control": "public, max-age=31536000, immutable",
    "Accept-Ranges": "bytes",
    "Content-Disposition": "inline",
  };

  const daCopia = await daBorda(req);
  if (daCopia) return daCopia;
  guardarNaBorda(req, async () => {
    const inteiro = await bucket.get(chaveVideo(id));
    return inteiro
      ? new Response(inteiro.body, {
          headers: { ...cabecalhos, "Content-Type": inteiro.httpMetadata?.contentType ?? "video/mp4", "Content-Length": String(inteiro.size) },
        })
      : null;
  });

  // Só o formato "bytes=inicio-" ou "bytes=inicio-fim" (o que os players de vídeo pedem)
  const pedido = /^bytes=(\d+)-(\d*)$/.exec(req.headers.get("range") ?? "");
  if (pedido) {
    const inicio = Number(pedido[1]);
    const fim = pedido[2] ? Number(pedido[2]) : undefined;
    if (fim !== undefined && fim < inicio) return new Response(null, { status: 416 });
    const trecho = await bucket
      .get(chaveVideo(id), { range: { offset: inicio, length: fim !== undefined ? fim - inicio + 1 : undefined } })
      .catch(() => "fora" as const); // trecho além do fim do arquivo
    if (trecho === "fora") return new Response(null, { status: 416 });
    if (!trecho) return new Response(null, { status: 404 });
    if (inicio >= trecho.size) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${trecho.size}` } });
    const ultimo = Math.min(fim ?? trecho.size - 1, trecho.size - 1);
    return new Response(trecho.body, {
      status: 206,
      headers: {
        ...cabecalhos,
        "Content-Type": trecho.httpMetadata?.contentType ?? "video/mp4",
        "Content-Range": `bytes ${inicio}-${ultimo}/${trecho.size}`,
        "Content-Length": String(ultimo - inicio + 1),
      },
    });
  }

  const video = await bucket.get(chaveVideo(id));
  if (!video) return new Response(null, { status: 404 });
  return new Response(video.body, {
    headers: { ...cabecalhos, "Content-Type": video.httpMetadata?.contentType ?? "video/mp4", "Content-Length": String(video.size) },
  });
}
