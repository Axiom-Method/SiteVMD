"use server";

import { redirect } from "next/navigation";
import { encerrarOutrasSessoes, exigirAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { conferirTotp, novoSegredo } from "@/lib/totp";
import { registrarAuditoria } from "@/services/auditoria.service";

/**
 * Verificação em duas etapas (app autenticador) do próprio admin. É obrigatória: sem ela, só esta tela
 * funciona (lib/auth.ts, exigirAdmin). Por isso estas ações aceitam admin ainda sem a verificação.
 */
const sem2FA = { semDoisFatores: true };
const aviso = (tipo: "ok" | "erro", texto: string) => `/admin/conta?${tipo}=${encodeURIComponent(texto)}`;

/** Passo 1: gera a chave (fica pendente até o ADM provar que ela está no celular). */
export async function comecarDoisFatores(): Promise<void> {
  const admin = await exigirAdmin(sem2FA);
  if (admin.doisFatores) redirect("/admin/conta"); // trocar de celular passa por trocarCelular (pede código)
  await db.admin.update({ where: { id: admin.id }, data: { totpPendente: novoSegredo() } });
  redirect("/admin/conta");
}

/** Passo 2: o código do app confere com a chave pendente → a verificação passa a valer no login. */
export async function confirmarDoisFatores(form: FormData): Promise<void> {
  const admin = await exigirAdmin(sem2FA);
  const conta = await db.admin.findUniqueOrThrow({ where: { id: admin.id }, select: { totpPendente: true } });
  if (!conta.totpPendente) redirect(aviso("erro", "Clique em \"Ativar\" para gerar a chave primeiro."));
  const passo = conferirTotp(conta.totpPendente, String(form.get("codigo") ?? ""), null);
  if (passo === null) redirect(aviso("erro", "O código não confere. Veja se a chave foi digitada certa e se a hora do celular está automática."));

  await db.admin.update({
    where: { id: admin.id },
    data: { totpSegredo: conta.totpPendente, totpPendente: null, totpUltimoPasso: passo },
  });
  // Quem entrou só com a senha em outro lugar perde o acesso
  await encerrarOutrasSessoes(admin.id);
  await registrarAuditoria(admin.id, "admin.2fa_ativado", admin.email);
  redirect(aviso("ok", "Verificação em duas etapas ativada. A partir de agora o login pede o código do app."));
}

export async function cancelarDoisFatores(): Promise<void> {
  const admin = await exigirAdmin(sem2FA);
  await db.admin.update({ where: { id: admin.id }, data: { totpPendente: null } });
  redirect("/admin/conta");
}

/**
 * Trocar de celular: com um código do celular atual, desliga a chave antiga e gera uma nova para
 * configurar no celular novo. Até confirmar, só esta tela funciona. Quem pegou a sessão aberta sem o
 * celular não consegue trocar.
 */
export async function trocarCelular(form: FormData): Promise<void> {
  const admin = await exigirAdmin();
  const conta = await db.admin.findUniqueOrThrow({ where: { id: admin.id }, select: { totpSegredo: true, totpUltimoPasso: true } });
  if (!conta.totpSegredo || conferirTotp(conta.totpSegredo, String(form.get("codigo") ?? ""), conta.totpUltimoPasso) === null) {
    redirect(aviso("erro", "O código não confere."));
  }
  await db.admin.update({
    where: { id: admin.id },
    data: { totpSegredo: null, totpUltimoPasso: null, totpPendente: novoSegredo() },
  });
  await registrarAuditoria(admin.id, "admin.2fa_trocado", admin.email);
  redirect(aviso("ok", "Chave antiga desligada. Configure o celular novo com a chave abaixo."));
}
