import { getCloudflareContext } from "@opennextjs/cloudflare";

/**
 * Limite de pedidos por IP, no código (a regra do painel da Cloudflare é a primeira barreira; esta é a segunda).
 * - Na Cloudflare: o limitador nativo dos Workers (bindings LIMITE_LOGIN e LIMITE_API no wrangler.jsonc).
 *   Ele conta por datacenter e é aproximado, o que basta contra robôs e tentativas em massa.
 * - No `npm run dev` (sem o binding): uma contagem simples em memória, com os mesmos números.
 */
export type TipoLimite = "login" | "api";

/** Pedidos por minuto, por IP. Mudar aqui exige mudar também o wrangler.jsonc. */
export const LIMITES: Record<TipoLimite, { binding: string; porMinuto: number }> = {
  login: { binding: "LIMITE_LOGIN", porMinuto: 10 },
  api: { binding: "LIMITE_API", porMinuto: 120 },
};

type Limitador = { limit(opcoes: { key: string }): Promise<{ success: boolean }> };

function limitadorCloudflare(tipo: TipoLimite): Limitador | null {
  try {
    const env = getCloudflareContext().env as unknown as Record<string, unknown>;
    return (env[LIMITES[tipo].binding] as Limitador | undefined) ?? null;
  } catch {
    return null;
  }
}

// shortcut: contagem em memória só vale dentro de um processo; serve para o dev e como reserva.
const memoria = new Map<string, { inicio: number; n: number }>();

function dentroDoLimiteEmMemoria(chave: string, porMinuto: number, agora = Date.now()): boolean {
  const atual = memoria.get(chave);
  if (!atual || agora - atual.inicio >= 60_000) {
    if (memoria.size > 10_000) memoria.clear(); // não deixa a tabela crescer sem fim
    memoria.set(chave, { inicio: agora, n: 1 });
    return true;
  }
  atual.n += 1;
  return atual.n <= porMinuto;
}

/** true = pode seguir; false = passou do limite (responder 429). Sem IP conhecido, não limita. */
export async function dentroDoLimite(tipo: TipoLimite, ip: string | null): Promise<boolean> {
  if (!ip) return true;
  const chave = `${tipo}:${ip}`;
  const cf = limitadorCloudflare(tipo);
  if (cf) {
    try {
      return (await cf.limit({ key: chave })).success;
    } catch (erro) {
      console.error("[rate-limit] falha no limitador da Cloudflare; usando memória", erro);
    }
  }
  return dentroDoLimiteEmMemoria(chave, LIMITES[tipo].porMinuto);
}

/** IP real do visitante. Na Cloudflare, cf-connecting-ip é definido por ela (o visitante não consegue forjar). */
export function ipDe(cabecalhos: Headers): string | null {
  return cabecalhos.get("cf-connecting-ip") || cabecalhos.get("x-forwarded-for")?.split(",")[0]?.trim() || cabecalhos.get("x-real-ip") || null;
}

export const _testes = { dentroDoLimiteEmMemoria, memoria };
