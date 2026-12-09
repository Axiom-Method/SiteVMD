import { z } from "zod";
import { TIPOS_DESTAQUE } from "@/constants/noticias";

/** Limites de vídeo enviado como arquivo (o link do YouTube/Vimeo não tem limite e é o recomendado). */
export const VIDEO_MAX_BYTES = 50 * 1024 * 1024;
export const VIDEO_MAX_SEGUNDOS = 45;
/** Formatos que os navegadores tocam direto no <video> */
export const VIDEO_TIPOS = ["video/mp4", "video/webm", "video/quicktime"] as const;

/** Nome de cada tipo no painel (o site público usa os dicionários de idioma). */
export const ROTULO_TIPO: Record<(typeof TIPOS_DESTAQUE)[number], string> = { gol: "Gol", lance: "Lance", "melhores-momentos": "Melhores momentos" };

const texto = (max: number) => z.string().trim().max(max);

/** Dados comuns a qualquer vídeo (link ou arquivo). Atleta e/ou notícia: pelo menos um. */
export const dadosVideoSchema = z
  .object({
    titulo: texto(120).min(2, "Informe o título do vídeo."),
    tipo: z.enum(TIPOS_DESTAQUE, { message: "Escolha o tipo do vídeo." }),
    competicao: texto(80).optional().transform((v) => v || null),
    data: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida.")
      .transform((v) => new Date(`${v}T12:00:00Z`)),
    atletaSlug: texto(80).optional().transform((v) => v || null),
    noticiaId: texto(40).optional().transform((v) => v || null),
  })
  .refine((v) => v.atletaSlug || v.noticiaId, { message: "O vídeo precisa ser de um atleta ou de uma notícia." });
