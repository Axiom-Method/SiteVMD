import { headers } from "next/headers";
import { db } from "@/lib/db";
import { ipDe } from "@/security/rate-limit";

/** IP do visitante (na Cloudflare, cf-connecting-ip, que o visitante não consegue forjar). */
export async function ipDaRequisicao(): Promise<string | null> {
  return ipDe(await headers());
}

/** Registra quem fez o quê no painel (login, alterações), com o IP da requisição. */
export async function registrarAuditoria(adminId: string | null, acao: string, alvo: string, detalhes?: object): Promise<void> {
  await db.logAuditoria.create({ data: { adminId, acao, alvo, detalhes: detalhes ?? undefined, ip: await ipDaRequisicao() } });
}
