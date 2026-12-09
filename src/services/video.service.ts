import { TIPOS_DESTAQUE, VIDEO_SEMANA, VIDEOS_DESTAQUE, type TipoDestaque, type VideoDestaque } from "@/constants/noticias";
import { bancoConfigurado, db } from "@/lib/db";

/**
 * Vídeos para o site público (galeria do atleta, notícias, destaques).
 * Sem banco, usa os vídeos de exemplo de src/constants/noticias.ts.
 */
const exemplos = (): VideoDestaque[] => [VIDEO_SEMANA, ...VIDEOS_DESTAQUE];

function duracaoTexto(seg: number | null): string {
  if (!seg) return "";
  return `${String(Math.floor(seg / 60)).padStart(2, "0")}:${String(seg % 60).padStart(2, "0")}`;
}

type Linha = {
  id: string;
  titulo: string;
  tipo: string;
  origem: string;
  codigo: string | null;
  duracaoSeg: number | null;
  competicao: string | null;
  data: Date;
  atletaSlug: string | null;
  atleta: { nome: string } | null;
};

function paraDestaque(v: Linha): VideoDestaque {
  return {
    id: v.id,
    titulo: v.titulo,
    tipo: (TIPOS_DESTAQUE as readonly string[]).includes(v.tipo) ? (v.tipo as TipoDestaque) : "lance",
    atleta: v.atleta?.nome ?? "",
    atletaSlug: v.atletaSlug ?? "",
    competicao: v.competicao ?? "",
    data: v.data.toISOString().slice(0, 10),
    duracao: duracaoTexto(v.duracaoSeg),
    provedor: v.origem === "youtube" || v.origem === "vimeo" || v.origem === "arquivo" ? v.origem : undefined,
    // Arquivo: o player usa o id do próprio vídeo (/api/videos/<id>)
    videoId: v.origem === "arquivo" ? v.id : (v.codigo ?? undefined),
  };
}

const CAMPOS = {
  id: true,
  titulo: true,
  tipo: true,
  origem: true,
  codigo: true,
  duracaoSeg: true,
  competicao: true,
  data: true,
  atletaSlug: true,
  atleta: { select: { nome: true } },
} as const;

/** Vídeos de atletas publicados, do mais recente ao mais antigo (página de notícias). */
export async function listarVideosDestaque(): Promise<VideoDestaque[]> {
  if (!bancoConfigurado) return exemplos();
  try {
    const linhas = await db.video.findMany({ where: { atleta: { publicado: true } }, orderBy: { data: "desc" }, take: 60, select: CAMPOS });
    return linhas.map(paraDestaque);
  } catch (erro) {
    console.error("[videos] falha ao ler o banco", erro);
    return [];
  }
}

export async function videosDoAtleta(slug: string): Promise<VideoDestaque[]> {
  if (!bancoConfigurado) return exemplos().filter((v) => v.atletaSlug === slug);
  try {
    return (await db.video.findMany({ where: { atletaSlug: slug }, orderBy: { data: "desc" }, select: CAMPOS })).map(paraDestaque);
  } catch (erro) {
    console.error("[videos] falha ao ler o banco", erro);
    return [];
  }
}

export async function videosDaNoticia(noticiaId: string): Promise<VideoDestaque[]> {
  if (!bancoConfigurado) return [];
  try {
    return (await db.video.findMany({ where: { noticiaId }, orderBy: { data: "desc" }, select: CAMPOS })).map(paraDestaque);
  } catch (erro) {
    console.error("[videos] falha ao ler o banco", erro);
    return [];
  }
}
