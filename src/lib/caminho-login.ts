import { notFound, redirect } from "next/navigation";

/**
 * Endereço secreto do login do painel (ADMIN_PATH no .env / segredo da Cloudflare), ex.: "entrar-vmd-7k2p".
 * Com ele definido, /login e /admin sem sessão respondem 404: quem não sabe o endereço não acha o painel.
 * Sem ele (desenvolvimento), o login continua em /login.
 * Esconder o endereço só dificulta achar; a proteção de verdade é a senha + bloqueio após 5 erros.
 */
export function caminhoSecreto(): string | null {
  const valor = process.env.ADMIN_PATH?.trim().replace(/^\/+|\/+$/g, "").toLowerCase();
  // Pelo menos 8 caracteres, só letras, números e hífen; outro valor é ignorado (fica em /login)
  return valor && /^[a-z0-9-]{8,64}$/.test(valor) ? valor : null;
}

/** Quem não está logado no painel: com endereço secreto, 404 (não entrega o endereço); sem ele, /login. */
export function irParaLogin(): never {
  if (caminhoSecreto()) notFound();
  redirect("/login");
}
