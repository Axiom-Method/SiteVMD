/**
 * URLs de player de vídeo: só YouTube (domínio sem cookies) e Vimeo, os mesmos liberados
 * em frame-src na CSP (security/headers.ts).
 * A URL é montada a partir de provedor + ID validado, nunca de uma URL vinda do cadastro:
 * assim não há como embutir um domínio ou parâmetro arbitrário no iframe.
 */
export type ProvedorVideo = "youtube" | "vimeo";

const FORMATO_ID: Record<ProvedorVideo, RegExp> = {
  youtube: /^[A-Za-z0-9_-]{11}$/,
  vimeo: /^\d{6,12}$/,
};

export function idDeVideoValido(provedor: ProvedorVideo, id: string): boolean {
  return FORMATO_ID[provedor]?.test(id) ?? false;
}

/**
 * Lê o link colado no painel: youtube.com/watch?v=ID, youtu.be/ID, youtube.com/shorts/ID,
 * youtube.com/embed/ID ou vimeo.com/NUMERO. Devolve só provedor + ID validado (nunca a URL colada).
 */
export function lerLinkVideo(link: string): { provedor: ProvedorVideo; id: string } | null {
  let url: URL;
  try {
    url = new URL(link.trim());
  } catch {
    return null;
  }
  const host = url.hostname.replace(/^(www\.|m\.)/, "");
  const partes = url.pathname.split("/").filter(Boolean);
  let achado: { provedor: ProvedorVideo; id: string } | null = null;
  if (host === "youtu.be") achado = { provedor: "youtube", id: partes[0] ?? "" };
  else if (host === "youtube.com" || host === "youtube-nocookie.com") {
    const id = partes[0] === "watch" ? url.searchParams.get("v") : ["shorts", "embed", "live"].includes(partes[0] ?? "") ? partes[1] : null;
    achado = { provedor: "youtube", id: id ?? "" };
  } else if (host === "vimeo.com" || host === "player.vimeo.com") achado = { provedor: "vimeo", id: partes.find((p) => /^\d+$/.test(p)) ?? "" };
  return achado && idDeVideoValido(achado.provedor, achado.id) ? achado : null;
}

/** URL do player para o iframe, ou null se o ID não for válido. */
export function urlDoPlayer(provedor: ProvedorVideo, id: string, autoplay = true): string | null {
  if (!idDeVideoValido(provedor, id)) return null;
  const play = autoplay ? "1" : "0";
  if (provedor === "youtube") {
    return `https://www.youtube-nocookie.com/embed/${id}?autoplay=${play}&rel=0&modestbranding=1&playsinline=1`;
  }
  return `https://player.vimeo.com/video/${id}?autoplay=${play}&dnt=1&title=0&byline=0`;
}
