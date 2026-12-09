"use server";

import { redirect } from "next/navigation";
import { obterAdmin, type AdminLogado } from "@/lib/auth";
import { irParaLogin } from "@/lib/caminho-login";
import { db } from "@/lib/db";
import { conferirTotp, novoSegredo } from "@/lib/totp";
import { registrarAuditoria } from "@/services/auditoria.service";

/** Verificação em duas etapas (app autenticador) do próprio admin. */
async function exigirAdmin(): Promise<AdminLogado> {
  const admin = await obterAdmin();
  if (!admin) irParaLogin();
  return admin;
}
const aviso = (tipo: "ok" | "erro", texto: string) => `/admin/conta?${tipo}=${encodeURIComponent(texto)}`;

/** Passo 1: gera a chave (fica pendente até o ADM provar que ela está no celular). */
export async function comecarDoisFatores(): Promise<void> {
  const admin = await exigirAdmin();
  await db.admin.update({ where: { id: admin.id }, data: { totpPendente: novoSegredo() } });
  redirect("/admin/conta");
}

/** Passo 2: o código do app confere com a chave pendente → a verificação passa a valer no login. */
export async function confirmarDoisFatores(form: FormData): Promise<void> {
  const admin = await exigirAdmin();
  const conta = await db.admin.findUniqueOrThrow({ where: { id: admin.id }, select: { totpPendente: true } });
  if (!conta.totpPendente) redirect(aviso("erro", "Clique em \"Ativar\" para gerar a chave primeiro."));
  const passo = conferirTotp(conta.totpPendente, String(form.get("codigo") ?? ""), null);
  if (passo === null) redirect(aviso("erro", "O código não confere. Veja se a chave foi digitada certa e se a hora do celular está automática."));

  await db.admin.update({
    where: { id: admin.id },
    data: { totpSegredo: conta.totpPendente, totpPendente: null, totpUltimoPasso: passo },
  });
  await registrarAuditoria(admin.id, "admin.2fa_ativado", admin.email);
  redirect(aviso("ok", "Verificação em duas etapas ativada. A partir de agora o login pede o código do app."));
}

export async function cancelarDoisFatores(): Promise<void> {
  const admin = await exigirAdmin();
  await db.admin.update({ where: { id: admin.id }, data: { totpPendente: null } });
  redirect("/admin/conta");
}

/** Desligar exige um código válido: quem pegou a sessão aberta sem o celular não consegue. */
export async function desativarDoisFatores(form: FormData): Promise<void> {
  const admin = await exigirAdmin();
  const conta = await db.admin.findUniqueOrThrow({ where: { id: admin.id }, select: { totpSegredo: true, totpUltimoPasso: true } });
  if (!conta.totpSegredo) redirect("/admin/conta");
  if (conferirTotp(conta.totpSegredo, String(form.get("codigo") ?? ""), conta.totpUltimoPasso) === null) {
    redirect(aviso("erro", "O código não confere."));
  }
  await db.admin.update({ where: { id: admin.id }, data: { totpSegredo: null, totpUltimoPasso: null } });
  await registrarAuditoria(admin.id, "admin.2fa_desativado", admin.email);
  redirect(aviso("ok", "Verificação em duas etapas desativada."));
}
