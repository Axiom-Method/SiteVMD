import { obterAdmin } from "@/lib/auth";
import { bancoConfigurado, db } from "@/lib/db";
import { bucketMidia, chaveVideo, usoMidia } from "@/lib/storage";
import { registrarAuditoria } from "@/services/auditoria.service";
import { dadosVideoSchema, VIDEO_MAX_BYTES, VIDEO_MAX_SEGUNDOS, VIDEO_TIPOS } from "@/validations/video.schema";

/**
 * Envio de vídeo como arquivo pelo painel (o link do YouTube/Vimeo é uma ação do painel, sem esta rota).
 * O corpo da requisição é o próprio arquivo, que vai direto para o R2 sem ficar inteiro na memória;
 * os dados do vídeo (título, tipo...) vêm na URL. Limites: 50 MB e 45 s (a duração é medida no navegador).
 */
const erro = (status: number, mensagem: string) => Response.json({ erro: mensagem }, { status });

export async function POST(req: Request) {
  // Rotas não têm a checagem de origem das ações do Next: só aceita envio feito pelo próprio site
  // (URL.canParse: "Origin: null" ou valor quebrado é recusado em vez de virar erro 500)
  const origem = req.headers.get("origin");
  if (!origem || !URL.canParse(origem) || new URL(origem).host !== req.headers.get("host")) return erro(403, "Origem não permitida.");

  const admin = await obterAdmin();
  if (!admin) return erro(401, "Faça login de novo.");
  if (!admin.doisFatores) return erro(403, "Ative a verificação em duas etapas em Minha conta.");
  if (!bancoConfigurado) return erro(503, "O banco de dados não está configurado.");
  const bucket = bucketMidia();
  if (!bucket) return erro(503, "O armazenamento de vídeos (R2) não está ligado neste servidor.");

  const tipoArquivo = (req.headers.get("content-type") ?? "").split(";")[0].trim();
  if (!(VIDEO_TIPOS as readonly string[]).includes(tipoArquivo)) return erro(415, "Envie o vídeo em MP4, WebM ou MOV.");
  const tamanho = Number(req.headers.get("content-length"));
  if (!Number.isInteger(tamanho) || tamanho <= 0) return erro(411, "Tamanho do arquivo não informado.");
  if (tamanho > VIDEO_MAX_BYTES) return erro(413, "O vídeo passa de 50 MB. Prefira colar o link do YouTube.");

  const q = new URL(req.url).searchParams;
  const duracao = Math.round(Number(q.get("duracao")));
  if (!Number.isFinite(duracao) || duracao <= 0) return erro(400, "Duração do vídeo não informada.");
  if (duracao > VIDEO_MAX_SEGUNDOS + 1) return erro(400, "O vídeo passa de 45 segundos. Corte o clipe ou use o link do YouTube.");

  const dados = dadosVideoSchema.safeParse(Object.fromEntries(["titulo", "tipo", "competicao", "data", "atletaSlug", "noticiaId"].map((c) => [c, q.get(c) ?? undefined])));
  if (!dados.success) return erro(400, dados.error.issues[0]?.message ?? "Dados do vídeo inválidos.");

  const uso = await usoMidia();
  if (uso.nivel === "critico") return erro(507, "O armazenamento grátis está quase cheio. Exclua vídeos antigos ou use links do YouTube.");

  if (dados.data.atletaSlug && !(await db.atleta.findUnique({ where: { slug: dados.data.atletaSlug }, select: { slug: true } }))) {
    return erro(404, "Atleta não encontrado.");
  }
  if (dados.data.noticiaId && !(await db.noticia.findUnique({ where: { id: dados.data.noticiaId }, select: { id: true } }))) {
    return erro(404, "Notícia não encontrada.");
  }

  const video = await db.video.create({ data: { ...dados.data, origem: "arquivo", tamanho, duracaoSeg: duracao }, select: { id: true } });
  try {
    if (!req.body) throw new Error("sem corpo");
    // Na Cloudflare: repassa o arquivo em fluxo, com o tamanho fixo exigido pelo R2 (e garantido: não aceita mais bytes).
    // No `npm run dev` (Node) não existe FixedLengthStream: lê o arquivo inteiro (até 50 MB) e confere o tamanho.
    const Fixo = (globalThis as { FixedLengthStream?: new (tamanho: number) => TransformStream<Uint8Array, Uint8Array> }).FixedLengthStream;
    let corpo: ReadableStream | ArrayBuffer;
    if (Fixo) corpo = req.body.pipeThrough(new Fixo(tamanho));
    else {
      corpo = await req.arrayBuffer();
      if (corpo.byteLength !== tamanho) throw new Error("tamanho diferente do informado");
    }
    await bucket.put(chaveVideo(video.id), corpo, { httpMetadata: { contentType: tipoArquivo } });
  } catch (e) {
    await db.video.delete({ where: { id: video.id } }); // não deixa registro apontando para arquivo que não existe
    console.error("R2: falha ao guardar vídeo", e);
    return erro(500, "Não foi possível guardar o vídeo. Tente de novo.");
  }

  await registrarAuditoria(admin.id, "video.enviado", dados.data.atletaSlug ?? dados.data.noticiaId ?? "", { videoId: video.id, bytes: tamanho });
  return Response.json({ id: video.id });
}
