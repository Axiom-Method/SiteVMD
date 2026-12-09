import { excluirVideo } from "@/app/(admin)/admin/videos/acoes";
import { ConfirmarExclusao } from "@/components/admin/ConfirmarExclusao";
import { FormVideo } from "@/components/admin/videos/FormVideo";
import { db } from "@/lib/db";
import { usoMidia } from "@/lib/storage";
import { ROTULO_TIPO } from "@/validations/video.schema";

const ORIGEM: Record<string, string> = { youtube: "YouTube", vimeo: "Vimeo", arquivo: "Arquivo" };
const data = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeZone: "UTC" });

/** Vídeos de um atleta ou de uma notícia no painel: lista, exclusão e formulário para adicionar. */
export async function SecaoVideos({ atletaSlug, noticiaId, voltar }: { atletaSlug?: string; noticiaId?: string; voltar: string }) {
  const [videos, uso] = await Promise.all([
    db.video.findMany({ where: atletaSlug ? { atletaSlug } : { noticiaId }, orderBy: { data: "desc" } }),
    usoMidia(),
  ]);

  return (
    <section id="videos" className="admin-secao" aria-labelledby="videos-titulo">
      <h2 id="videos-titulo" className="admin__subtitulo">Vídeos</h2>
      <p className="admin__texto">
        Prefira <strong>links do YouTube</strong> (podem ser &quot;não listados&quot;): não ocupam espaço. Arquivos ficam limitados a{" "}
        <strong>45 segundos e 50 MB</strong>.
      </p>

      {videos.length === 0 ? (
        <p className="vazio">Nenhum vídeo ainda.</p>
      ) : (
        <table className="admin-tabela">
          <thead>
            <tr>
              <th scope="col">Título</th>
              <th scope="col">Tipo</th>
              <th scope="col">Data</th>
              <th scope="col">Onde está</th>
              <th scope="col">
                <span className="sr-only">Ações</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {videos.map((v) => (
              <tr key={v.id}>
                <td>{v.titulo}</td>
                <td>{ROTULO_TIPO[v.tipo as keyof typeof ROTULO_TIPO] ?? v.tipo}</td>
                <td>{data.format(v.data)}</td>
                <td>
                  {ORIGEM[v.origem] ?? v.origem}
                  {v.origem === "arquivo" && ` · ${(v.tamanho / 1024 ** 2).toFixed(1)} MB`}
                </td>
                <td>
                  <form action={excluirVideo}>
                    <input type="hidden" name="id" value={v.id} />
                    <input type="hidden" name="voltar" value={voltar} />
                    <ConfirmarExclusao mensagem="Excluir este vídeo? Não dá para desfazer." />
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <div className="admin-form__largo">
        <FormVideo atletaSlug={atletaSlug} noticiaId={noticiaId} voltar={voltar} envioBloqueado={uso.nivel === "critico"} />
      </div>
    </section>
  );
}
