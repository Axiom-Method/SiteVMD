"use server";

import { redirect } from "next/navigation";
import { obterAdmin, type AdminLogado } from "@/lib/auth";
import { irParaLogin } from "@/lib/caminho-login";
import { db } from "@/lib/db";
import { bucketMidia, chaveVideo } from "@/lib/storage";
import { registrarAuditoria } from "@/services/auditoria.service";
import { noticiaSchema, slugDoTitulo } from "@/validations/noticia.schema";

/** Notícias no painel. Cada ação confere a sessão de novo no servidor. */
async function exigirAdmin(): Promise<AdminLogado> {
  const admin = await obterAdmin();
  if (!admin) irParaLogin();
  return admin;
}

const comAviso = (caminho: string, tipo: "ok" | "erro", texto: string) => `${caminho}?${tipo}=${encodeURIComponent(texto)}`;

const lerForm = (form: FormData) =>
  noticiaSchema.safeParse({ titulo: form.get("titulo"), conteudo: form.get("conteudo"), publicada: form.get("publicada") === "on" });

/** Endereço livre: "titulo", "titulo-2", "titulo-3"... */
async function slugLivre(titulo: string): Promise<string> {
  const base = slugDoTitulo(titulo);
  for (let n = 1; n < 100; n++) {
    const slug = n === 1 ? base : `${base}-${n}`;
    if (!(await db.noticia.findUnique({ where: { slug }, select: { id: true } }))) return slug;
  }
  return `${base}-${Date.now()}`;
}

export async function criarNoticia(form: FormData): Promise<void> {
  const admin = await exigirAdmin();
  const dados = lerForm(form);
  if (!dados.success) redirect(comAviso("/admin/noticias/nova", "erro", dados.error.issues[0]?.message ?? "Dados inválidos."));

  const noticia = await db.noticia.create({
    data: { ...dados.data, slug: await slugLivre(dados.data.titulo), publicadaEm: dados.data.publicada ? new Date() : null, autorId: admin.id },
    select: { id: true, slug: true },
  });
  await registrarAuditoria(admin.id, "noticia.criada", noticia.slug);
  redirect(comAviso(`/admin/noticias/${noticia.id}`, "ok", "Notícia criada. Agora você pode adicionar vídeos."));
}

export async function salvarNoticia(form: FormData): Promise<void> {
  const admin = await exigirAdmin();
  const id = String(form.get("id") ?? "");
  const voltar = `/admin/noticias/${encodeURIComponent(id)}`;
  const atual = await db.noticia.findUnique({ where: { id }, select: { slug: true, publicadaEm: true } });
  if (!atual) redirect(comAviso("/admin/noticias", "erro", "Notícia não encontrada."));

  const dados = lerForm(form);
  if (!dados.success) redirect(comAviso(voltar, "erro", dados.error.issues[0]?.message ?? "Dados inválidos."));

  // O endereço não muda (links já compartilhados continuam valendo); a data é a da primeira publicação
  await db.noticia.update({
    where: { id },
    data: { ...dados.data, publicadaEm: atual.publicadaEm ?? (dados.data.publicada ? new Date() : null) },
  });
  await registrarAuditoria(admin.id, "noticia.alterada", atual.slug);
  redirect(comAviso(voltar, "ok", dados.data.publicada ? "Notícia salva e publicada." : "Notícia salva (rascunho, fora do site)."));
}

export async function excluirNoticia(form: FormData): Promise<void> {
  const admin = await exigirAdmin();
  const id = String(form.get("id") ?? "");
  const noticia = await db.noticia.findUnique({ where: { id }, select: { slug: true, videos: { where: { origem: "arquivo" }, select: { id: true } } } });
  if (!noticia) redirect(comAviso("/admin/noticias", "erro", "Notícia não encontrada."));

  await db.noticia.delete({ where: { id } }); // os vídeos da notícia saem junto (onDelete: Cascade)
  const bucket = bucketMidia();
  for (const v of noticia.videos) await bucket?.delete(chaveVideo(v.id)).catch((erro) => console.error("R2: falha ao apagar vídeo", erro));
  await registrarAuditoria(admin.id, "noticia.excluida", noticia.slug);
  redirect(comAviso("/admin/noticias", "ok", "Notícia excluída."));
}
