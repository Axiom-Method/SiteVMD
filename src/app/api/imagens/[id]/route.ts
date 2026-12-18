import { daBorda, guardarNaBorda } from "@/lib/cache-borda";
import { bancoConfigurado, db } from "@/lib/db";
import { bucketMidia, chaveImagem } from "@/lib/storage";

/**
 * Entrega uma imagem enviada pelo painel, sem metadados (EXIF/GPS).
 * Primeiro a cópia na borda da Cloudflare (src/lib/cache-borda.ts); depois o R2 (fotos novas, sem consultar o
 * banco); senão, o banco (fotos antigas).
 * O conteúdo de um id nunca muda (trocar a foto cria outro id), então o cache é longo e imutável.
 * Só leitura: o envio e a exclusão são ações do painel, com sessão de admin.
 */
const CABECALHOS = { "Cache-Control": "public, max-age=31536000, immutable", "Content-Disposition": "inline" };

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[a-z0-9]{20,32}$/.test(id)) return new Response(null, { status: 404 });

  const daCopia = await daBorda(req);
  if (daCopia) return daCopia;
  const resposta = await buscar(id);
  if (resposta.ok) {
    const copia = resposta.clone();
    guardarNaBorda(req, async () => copia);
  }
  return resposta;
}

async function buscar(id: string): Promise<Response> {
  const doR2 = await bucketMidia()?.get(chaveImagem(id));
  if (doR2) {
    return new Response(doR2.body, {
      headers: { ...CABECALHOS, "Content-Type": doR2.httpMetadata?.contentType ?? "image/jpeg", "Content-Length": String(doR2.size) },
    });
  }

  if (!bancoConfigurado) return new Response(null, { status: 404 });
  const imagem = await db.imagem.findUnique({ where: { id }, select: { dados: true, tipo: true } });
  if (!imagem?.dados) return new Response(null, { status: 404 });

  return new Response(new Uint8Array(imagem.dados), {
    headers: { ...CABECALHOS, "Content-Type": imagem.tipo, "Content-Length": String(imagem.dados.length) },
  });
}
