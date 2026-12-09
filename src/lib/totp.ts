import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

/**
 * Segundo fator do login: código de 6 dígitos que muda a cada 30 s (TOTP, RFC 6238), o mesmo padrão do
 * Google Authenticator, Microsoft Authenticator, Authy e afins. O segredo fica no banco e no celular do ADM.
 */
const ALFABETO = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const PASSO_S = 30;
export const EMISSOR = "VMD Painel";

export function paraBase32(dados: Uint8Array): string {
  let bits = 0;
  let valor = 0;
  let saida = "";
  for (const byte of dados) {
    valor = (valor << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      saida += ALFABETO[(valor >>> (bits - 5)) & 31];
      bits -= 5;
    }
    valor &= (1 << bits) - 1;
  }
  if (bits > 0) saida += ALFABETO[(valor << (5 - bits)) & 31];
  return saida;
}

function deBase32(texto: string): Buffer {
  let bits = 0;
  let valor = 0;
  const saida: number[] = [];
  for (const c of texto.toUpperCase().replace(/[\s=]/g, "")) {
    const i = ALFABETO.indexOf(c);
    if (i < 0) throw new Error("Chave inválida.");
    valor = (valor << 5) | i;
    bits += 5;
    if (bits >= 8) {
      saida.push((valor >>> (bits - 8)) & 255);
      bits -= 8;
      valor &= (1 << bits) - 1;
    }
  }
  return Buffer.from(saida);
}

/** 20 bytes aleatórios em base32 (32 letras), o tamanho recomendado para HMAC-SHA1. */
export const novoSegredo = () => paraBase32(randomBytes(20));
export const SEGREDO_VALIDO = /^[A-Z2-7]{32}$/;

export const passoAtual = (agora = Date.now()) => Math.floor(agora / 1000 / PASSO_S);

export function codigoTotp(segredo: string, passo: number): string {
  const contador = Buffer.alloc(8);
  contador.writeBigUInt64BE(BigInt(passo));
  const h = createHmac("sha1", deBase32(segredo)).update(contador).digest();
  const deslocamento = h[h.length - 1] & 15;
  return String((h.readUInt32BE(deslocamento) & 0x7fffffff) % 1_000_000).padStart(6, "0");
}

/**
 * Confere o código aceitando 30 s antes ou depois (relógio do celular um pouco fora).
 * Devolve o passo usado, para gravar: um código já usado (passo <= ultimoPasso) não vale de novo.
 */
export function conferirTotp(segredo: string, codigo: string, ultimoPasso: number | null, agora = Date.now()): number | null {
  const limpo = codigo.replace(/\s/g, "");
  if (!/^\d{6}$/.test(limpo)) return null;
  const atual = passoAtual(agora);
  for (const passo of [atual - 1, atual, atual + 1]) {
    if (ultimoPasso !== null && passo <= ultimoPasso) continue;
    if (timingSafeEqual(Buffer.from(codigoTotp(segredo, passo)), Buffer.from(limpo))) return passo;
  }
  return null;
}

/** Link que o celular abre direto no app autenticador. */
export const linkAutenticador = (segredo: string, email: string) =>
  `otpauth://totp/${encodeURIComponent(EMISSOR)}:${encodeURIComponent(email)}?secret=${segredo}&issuer=${encodeURIComponent(EMISSOR)}&algorithm=SHA1&digits=6&period=${PASSO_S}`;
