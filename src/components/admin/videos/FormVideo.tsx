"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { adicionarVideoLink } from "@/app/(admin)/admin/videos/acoes";
import { TIPOS_DESTAQUE } from "@/constants/noticias";
import { ROTULO_TIPO, VIDEO_MAX_BYTES, VIDEO_MAX_SEGUNDOS, VIDEO_TIPOS } from "@/validations/video.schema";

type Props = { atletaSlug?: string; noticiaId?: string; voltar: string; envioBloqueado: boolean };

/** Lê a duração do arquivo no próprio navegador, antes de enviar. */
function duracaoDoArquivo(arquivo: File): Promise<number> {
  return new Promise((ok, falha) => {
    const url = URL.createObjectURL(arquivo);
    const video = document.createElement("video");
    video.preload = "metadata";
    video.onloadedmetadata = () => {
      URL.revokeObjectURL(url);
      ok(video.duration);
    };
    video.onerror = () => {
      URL.revokeObjectURL(url);
      falha(new Error("O navegador não conseguiu abrir este vídeo. Use MP4."));
    };
    video.src = url;
  });
}

/**
 * Adicionar vídeo: por link do YouTube/Vimeo (padrão, não ocupa espaço) ou por arquivo
 * (até 45 s e 50 MB, guardado no R2). O mesmo formulário serve para atleta e notícia.
 */
export function FormVideo({ atletaSlug, noticiaId, voltar, envioBloqueado }: Props) {
  const router = useRouter();
  const [aba, setAba] = useState<"link" | "arquivo">("link");
  const [estado, setEstado] = useState<{ tipo: "enviando"; pct: number } | { tipo: "erro" | "ok"; texto: string } | null>(null);
  const hoje = new Date().toLocaleDateString("sv-SE"); // aaaa-mm-dd no fuso de quem usa o painel

  async function enviarArquivo(e: FormEvent<HTMLFormElement>) {
    if (aba !== "arquivo") return; // link: segue para a ação do servidor
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const arquivo = form.get("arquivo");
    if (!(arquivo instanceof File) || arquivo.size === 0) return setEstado({ tipo: "erro", texto: "Escolha o arquivo do vídeo." });
    if (!(VIDEO_TIPOS as readonly string[]).includes(arquivo.type)) return setEstado({ tipo: "erro", texto: "Envie o vídeo em MP4, WebM ou MOV." });
    if (arquivo.size > VIDEO_MAX_BYTES) {
      return setEstado({ tipo: "erro", texto: `O vídeo tem ${(arquivo.size / 1024 ** 2).toFixed(0)} MB; o máximo é 50 MB. Prefira o link do YouTube.` });
    }
    let duracao: number;
    try {
      duracao = await duracaoDoArquivo(arquivo);
    } catch (erro) {
      return setEstado({ tipo: "erro", texto: (erro as Error).message });
    }
    if (duracao > VIDEO_MAX_SEGUNDOS + 0.5) {
      return setEstado({ tipo: "erro", texto: `O vídeo tem ${Math.round(duracao)} s; o máximo é 45 s. Corte o clipe ou use o link do YouTube.` });
    }

    const q = new URLSearchParams({ duracao: String(Math.round(duracao)) });
    for (const c of ["titulo", "tipo", "competicao", "data", "atletaSlug", "noticiaId"]) q.set(c, String(form.get(c) ?? ""));

    // XMLHttpRequest em vez de fetch: só ele informa o progresso do envio
    setEstado({ tipo: "enviando", pct: 0 });
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `/api/admin/videos?${q}`);
    xhr.setRequestHeader("Content-Type", arquivo.type);
    xhr.upload.onprogress = (ev) => ev.lengthComputable && setEstado({ tipo: "enviando", pct: Math.round((ev.loaded / ev.total) * 100) });
    xhr.onerror = () => setEstado({ tipo: "erro", texto: "A conexão caiu durante o envio. Tente de novo." });
    xhr.onload = () => {
      if (xhr.status === 200) {
        setEstado({ tipo: "ok", texto: "Vídeo enviado." });
        router.refresh();
      } else {
        let texto = "Não foi possível enviar o vídeo.";
        try {
          texto = JSON.parse(xhr.responseText).erro ?? texto;
        } catch {}
        setEstado({ tipo: "erro", texto });
      }
    };
    xhr.send(arquivo);
  }

  const enviando = estado?.tipo === "enviando";

  return (
    <form action={adicionarVideoLink} onSubmit={enviarArquivo} className="admin-form">
      <input type="hidden" name="voltar" value={voltar} />
      {atletaSlug && <input type="hidden" name="atletaSlug" value={atletaSlug} />}
      {noticiaId && <input type="hidden" name="noticiaId" value={noticiaId} />}
      <fieldset>
        <legend>Adicionar vídeo</legend>
        <div className="filtros__grupo" role="group" aria-label="Como adicionar">
          <button type="button" className="pilula" aria-pressed={aba === "link"} onClick={() => setAba("link")}>
            Colar link do YouTube (recomendado)
          </button>
          <button type="button" className="pilula" aria-pressed={aba === "arquivo"} onClick={() => setAba("arquivo")}>
            Enviar arquivo
          </button>
        </div>

        {aba === "link" ? (
          <div className="campo admin-form__largo">
            <label htmlFor="video-link">Link do vídeo</label>
            <input id="video-link" name="link" type="url" required placeholder="https://www.youtube.com/watch?v=..." />
            <p className="campo__dica">YouTube (pode ser &quot;não listado&quot;) ou Vimeo. Não ocupa espaço no armazenamento do site.</p>
          </div>
        ) : envioBloqueado ? (
          <p className="admin-aviso admin-aviso--erro admin-form__largo">
            O armazenamento grátis está quase cheio: o envio de arquivos está pausado. Exclua vídeos antigos ou use o link do YouTube.
          </p>
        ) : (
          <div className="campo admin-form__largo">
            <label htmlFor="video-arquivo">Arquivo do vídeo</label>
            <input id="video-arquivo" name="arquivo" type="file" accept={VIDEO_TIPOS.join(",")} required />
            <p className="campo__dica">
              <strong>Até 45 segundos e até 50 MB</strong> (MP4 de preferência). Vídeos maiores: suba no YouTube como &quot;não listado&quot; e
              cole o link.
            </p>
          </div>
        )}

        <div className="admin-grade admin-form__largo">
          <div className="campo">
            <label htmlFor="video-titulo">Título</label>
            <input id="video-titulo" name="titulo" required minLength={2} maxLength={120} placeholder="Ex.: Gol de falta na final" />
          </div>
          <div className="campo">
            <label htmlFor="video-tipo">Tipo</label>
            <select id="video-tipo" name="tipo" defaultValue="gol">
              {TIPOS_DESTAQUE.map((t) => (
                <option key={t} value={t}>
                  {ROTULO_TIPO[t]}
                </option>
              ))}
            </select>
          </div>
          <div className="campo">
            <label htmlFor="video-competicao">Competição (opcional)</label>
            <input id="video-competicao" name="competicao" maxLength={80} placeholder="Ex.: Copa Sub-17" />
          </div>
          <div className="campo">
            <label htmlFor="video-data">Data do jogo</label>
            <input id="video-data" name="data" type="date" required defaultValue={hoje} max={hoje} suppressHydrationWarning />
          </div>
        </div>
      </fieldset>

      {estado && estado.tipo !== "enviando" && (
        <p className={`admin-aviso admin-aviso--${estado.tipo}`} role={estado.tipo === "erro" ? "alert" : "status"}>
          {estado.texto}
        </p>
      )}
      <button type="submit" className="btn btn--primario" disabled={enviando || (aba === "arquivo" && envioBloqueado)}>
        {enviando ? `Enviando... ${estado.pct}%` : aba === "link" ? "Adicionar vídeo" : "Enviar vídeo"}
      </button>
    </form>
  );
}
