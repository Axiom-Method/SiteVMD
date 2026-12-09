"use server";

import { redirect } from "next/navigation";
import { obterAdmin, type AdminLogado } from "@/lib/auth";
import { irParaLogin } from "@/lib/caminho-login";
import { db } from "@/lib/db";
import { bucketMidia, chaveVideo } from "@/lib/storage";
import { lerLinkVideo } from "@/security/video-url";
import { registrarAuditoria } from "@/services/auditoria.service";
import { dadosVideoSchema } from "@/validations/video.schema";

/**
 * Vídeos por link (YouTube/Vimeo) e exclusão, para atletas e notícias.
 * O envio de arquivo é feito por /api/admin/videos (o arquivo não passa por uma ação do Next).
 */
async function exigirAdmin(): Promise<AdminLogado> {
  const admin = await obterAdmin();
  if (!admin) irParaLogin();
  return admin;
}

/** Só volta para páginas do próprio painel. */
const voltarPara = (form: FormData) => {
  const v = String(form.get("voltar") ?? "");
  return /^\/admin\/[\w\-/]+$/.test(v) ? v : "/admin";
};
const comAviso = (caminho: string, tipo: "ok" | "erro", texto: string) => `${caminho}?${tipo}=${encodeURIComponent(texto)}#videos`;

export async function adicionarVideoLink(form: FormData): Promise<void> {
  const admin = await exigirAdmin();
  const voltar = voltarPara(form);

  const link = lerLinkVideo(String(form.get("link") ?? ""));
  if (!link) redirect(comAviso(voltar, "erro", "Link não reconhecido. Cole o endereço do vídeo no YouTube ou no Vimeo."));

  const dados = dadosVideoSchema.safeParse({
    titulo: form.get("titulo"),
    tipo: form.get("tipo"),
    competicao: form.get("competicao") ?? undefined,
    data: form.get("data"),
    atletaSlug: form.get("atletaSlug") ?? undefined,
    noticiaId: form.get("noticiaId") ?? undefined,
  });
  if (!dados.success) redirect(comAviso(voltar, "erro", dados.error.issues[0]?.message ?? "Dados do vídeo inválidos."));

  if (dados.data.atletaSlug && !(await db.atleta.findUnique({ where: { slug: dados.data.atletaSlug }, select: { slug: true } }))) {
    redirect(comAviso(voltar, "erro", "Salve os dados do atleta uma vez antes de adicionar vídeos."));
  }
  if (dados.data.noticiaId && !(await db.noticia.findUnique({ where: { id: dados.data.noticiaId }, select: { id: true } }))) {
    redirect(comAviso(voltar, "erro", "Notícia não encontrada."));
  }

  const video = await db.video.create({ data: { ...dados.data, origem: link.provedor, codigo: link.id }, select: { id: true } });
  await registrarAuditoria(admin.id, "video.link", dados.data.atletaSlug ?? dados.data.noticiaId ?? "", { videoId: video.id, provedor: link.provedor });
  redirect(comAviso(voltar, "ok", "Vídeo adicionado."));
}

export async function excluirVideo(form: FormData): Promise<void> {
  const admin = await exigirAdmin();
  const voltar = voltarPara(form);
  const id = String(form.get("id") ?? "");

  const video = await db.video.findUnique({ where: { id }, select: { id: true, origem: true, atletaSlug: true, noticiaId: true } });
  if (!video) redirect(comAviso(voltar, "erro", "Vídeo não encontrado."));

  await db.video.delete({ where: { id } });
  if (video.origem === "arquivo") {
    await bucketMidia()?.delete(chaveVideo(id)).catch((erro) => console.error("R2: falha ao apagar vídeo", erro));
  }
  await registrarAuditoria(admin.id, "video.excluido", video.atletaSlug ?? video.noticiaId ?? "", { videoId: id });
  redirect(comAviso(voltar, "ok", "Vídeo excluído."));
}
