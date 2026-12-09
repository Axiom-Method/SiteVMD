import { z } from "zod";

/** Notícia no painel. O conteúdo é texto puro: uma linha em branco separa os parágrafos. */
export const noticiaSchema = z.object({
  titulo: z.string().trim().min(5, "O título precisa de pelo menos 5 letras.").max(140),
  conteudo: z.string().trim().min(20, "Escreva o texto da notícia (pelo menos 20 letras).").max(20000),
  publicada: z.boolean(),
});

/** Endereço a partir do título: "Atleta é convocado!" → "atleta-e-convocado". */
export function slugDoTitulo(titulo: string): string {
  return (
    titulo
      .normalize("NFD")
      .replace(/\p{Diacritic}/gu, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 80)
      .replace(/-+$/, "") || "noticia"
  );
}
