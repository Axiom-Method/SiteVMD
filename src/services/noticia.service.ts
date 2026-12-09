import { buscarNoticia as buscarExemplo, NOTICIAS, type NoticiaResumo } from "@/constants/noticias";
import { bancoConfigurado, db } from "@/lib/db";

/**
 * Notícias do site público: só as publicadas. Sem banco, usa as de exemplo (src/constants/noticias.ts).
 * O texto é puro: cada linha em branco separa um parágrafo (nada de HTML, então não há o que sanitizar).
 */
export type NoticiaPublica = NoticiaResumo & { id?: string };

export const paragrafos = (conteudo: string) =>
  conteudo
    .split(/\r?\n\s*\r?\n/)
    .map((p) => p.trim())
    .filter(Boolean);

type Linha = { id: string; slug: string; titulo: string; conteudo: string; publicadaEm: Date | null; criadoEm: Date };

const paraPublica = (n: Linha): NoticiaPublica => ({
  id: n.id,
  slug: n.slug,
  titulo: n.titulo,
  // Dia no horário de Brasília (em UTC, uma notícia publicada à noite cairia no dia seguinte)
  data: (n.publicadaEm ?? n.criadoEm).toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" }),
  corpo: paragrafos(n.conteudo),
});

export async function listarNoticias(): Promise<NoticiaPublica[]> {
  if (!bancoConfigurado) return [...NOTICIAS];
  try {
    return (await db.noticia.findMany({ where: { publicada: true }, orderBy: { publicadaEm: "desc" }, take: 50 })).map(paraPublica);
  } catch (erro) {
    console.error("[noticias] falha ao ler o banco", erro);
    return [];
  }
}

export async function buscarNoticiaPublicada(slug: string): Promise<NoticiaPublica | undefined> {
  if (!bancoConfigurado) return buscarExemplo(slug);
  try {
    const n = await db.noticia.findFirst({ where: { slug, publicada: true } });
    return n ? paraPublica(n) : undefined;
  } catch (erro) {
    console.error("[noticias] falha ao ler o banco", erro);
    return undefined;
  }
}
