import { getCloudflareContext } from "@opennextjs/cloudflare";
import { PrismaNeon } from "@prisma/adapter-neon";
import { PrismaClient } from "@prisma/client";

/**
 * Cliente do banco.
 * Sem DATABASE_URL o site continua no ar com os dados de exemplo (src/constants) e o painel
 * admin mostra o aviso de configuração: útil para quem roda o projeto sem o .env.
 *
 * - No Node (npm run dev / next start): um cliente só por processo (no dev o hot reload
 *   reaproveitaria conexões sem isso).
 * - Na Cloudflare: um cliente por requisição, pelo adaptador do Neon. O Worker não deixa uma
 *   requisição usar a conexão aberta por outra, então o cliente não pode ser global.
 */
export const bancoConfigurado = Boolean(process.env.DATABASE_URL);

const naCloudflare = typeof navigator !== "undefined" && navigator.userAgent === "Cloudflare-Workers";

const global_ = globalThis as unknown as { prisma?: PrismaClient };
const porRequisicao = new WeakMap<object, PrismaClient>();

function cliente(): PrismaClient {
  if (!naCloudflare) return (global_.prisma ??= new PrismaClient());
  const { ctx } = getCloudflareContext(); // ctx é um objeto novo a cada requisição
  let c = porRequisicao.get(ctx);
  if (!c) {
    c = new PrismaClient({ adapter: new PrismaNeon({ connectionString: process.env.DATABASE_URL! }) });
    porRequisicao.set(ctx, c);
  }
  return c;
}

/** Mesmo uso de sempre (db.atleta.findMany...): cada acesso pega o cliente certo para o ambiente. */
export const db = new Proxy({} as PrismaClient, {
  get(_, chave) {
    const c = cliente();
    const valor = Reflect.get(c, chave);
    return typeof valor === "function" ? valor.bind(c) : valor;
  },
});
