import { NextResponse, type NextRequest } from "next/server";
import { COOKIE_SESSAO } from "@/lib/auth-cookie";
import { caminhoSecreto } from "@/lib/caminho-login";
import { CABECALHO_IDIOMA, COOKIE_IDIOMA, ehIdioma, IDIOMA_PADRAO, localizar, separarIdioma } from "@/i18n/config";
import { buildCsp } from "@/security/headers";
import { dentroDoLimite, ipDe } from "@/security/rate-limit";

/** Rotas que não têm versão traduzida (admin, login, API e arquivos gerados na raiz). */
const SEM_IDIOMA = /^\/(admin|login|api|sitemap\.xml|robots\.txt|icon\.svg)(\/|$)/;

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const prefetch = request.headers.has("next-router-prefetch") || request.headers.get("purpose") === "prefetch";

  // ----- Painel admin: sem o cookie de sessão nem chega na página -----
  // (é só um filtro rápido; a sessão é validada de verdade no servidor, no layout e em cada ação)
  const naoEncontrado = () => NextResponse.rewrite(new URL("/404-sem-idioma", request.url));

  // ----- Login em endereço secreto (ADMIN_PATH): /login some e /<segredo> mostra o login -----
  const segredo = caminhoSecreto();
  let rota = pathname;
  if (segredo) {
    if (/^\/login(\/|$)/.test(pathname)) return naoEncontrado();
    if (pathname === `/${segredo}`) rota = "/login";
  }

  // ----- Limite de pedidos por IP (2ª barreira; a 1ª é a regra de rate limiting da Cloudflare) -----
  // Login: só os envios (POST) do formulário. API: tudo em /api (fotos, vídeos, envio de vídeo).
  const ip = ipDe(request.headers);
  const tipoLimite = rota === "/login" && request.method === "POST" ? "login" : /^\/api(\/|$)/.test(pathname) ? "api" : null;
  if (tipoLimite && !(await dentroDoLimite(tipoLimite, ip))) {
    return new NextResponse("Muitas tentativas. Espere um minuto e tente de novo.", {
      status: 429,
      headers: { "Retry-After": "60", "Content-Type": "text/plain; charset=utf-8" },
    });
  }

  const temSessao = request.cookies.has(COOKIE_SESSAO);
  if (/^\/api\/admin(\/|$)/.test(pathname) && !temSessao) {
    return NextResponse.json({ erro: "Não autorizado." }, { status: 401 });
  }
  if (/^\/admin(\/|$)/.test(pathname) && !temSessao) {
    // Com endereço secreto, o painel nem confirma que existe
    if (segredo) return naoEncontrado();
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = `?proximo=${encodeURIComponent(pathname)}`;
    return NextResponse.redirect(url);
  }

  // ----- Idioma -----
  // /pt/... não existe: o português fica sem prefixo
  if (pathname === "/pt" || pathname.startsWith("/pt/")) {
    const url = request.nextUrl.clone();
    url.pathname = pathname.slice(3) || "/";
    return NextResponse.redirect(url, 308);
  }

  const { idioma, caminho } = separarIdioma(rota);
  if (idioma !== IDIOMA_PADRAO && SEM_IDIOMA.test(caminho)) return naoEncontrado();

  // Sem prefixo, mas o visitante escolheu outro idioma no seletor: leva para a versão dele.
  // Só em navegação de página (buscadores não guardam cookie, então sempre veem o português aqui).
  const preferido = request.cookies.get(COOKIE_IDIOMA)?.value;
  if (
    idioma === IDIOMA_PADRAO &&
    !prefetch &&
    request.method === "GET" &&
    request.headers.get("sec-fetch-dest") === "document" &&
    ehIdioma(preferido) &&
    preferido !== IDIOMA_PADRAO &&
    !SEM_IDIOMA.test(rota)
  ) {
    const url = request.nextUrl.clone();
    url.pathname = localizar(preferido, pathname);
    return NextResponse.redirect(url, 307);
  }

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set(CABECALHO_IDIOMA, idioma);

  // ----- CSP com nonce (só nas páginas; prefetch não executa scripts) -----
  let csp: string | null = null;
  if (!prefetch) {
    const nonce = btoa(crypto.randomUUID());
    csp = buildCsp(nonce, process.env.NODE_ENV !== "production");
    requestHeaders.set("x-nonce", nonce);
    requestHeaders.set("Content-Security-Policy", csp);
  }

  // Com prefixo: reescreve para a rota real (/en/atletas → /atletas), mantendo a URL do visitante
  let response: NextResponse;
  // (e /<segredo> → /login)
  if (idioma !== IDIOMA_PADRAO || rota !== pathname) {
    const url = request.nextUrl.clone();
    url.pathname = caminho;
    response = NextResponse.rewrite(url, { request: { headers: requestHeaders } });
  } else {
    response = NextResponse.next({ request: { headers: requestHeaders } });
  }
  if (csp) response.headers.set("Content-Security-Policy", csp);
  return response;

  // TODO: rate limit por IP no /login e nas rotas /api.
}

export const config = {
  // Roda também no prefetch: sem ele, o prefetch de /en/... não seria reescrito.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|images/|malhas/|texturas/|fonts/|icons/).*)"],
};
