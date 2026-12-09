type Props = {
  acao: (form: FormData) => Promise<void>;
  noticia?: { id: string; titulo: string; conteudo: string; publicada: boolean };
};

/** Formulário de notícia (criar e editar). Texto puro: uma linha em branco separa os parágrafos. */
export function FormNoticia({ acao, noticia }: Props) {
  return (
    <form action={acao} className="admin-form">
      {noticia && <input type="hidden" name="id" value={noticia.id} />}
      <fieldset>
        <legend>Notícia</legend>
        <div className="campo">
          <label htmlFor="noticia-titulo">Título</label>
          <input id="noticia-titulo" name="titulo" required minLength={5} maxLength={140} defaultValue={noticia?.titulo} />
        </div>
        <div className="campo admin-form__largo">
          <label htmlFor="noticia-conteudo">Texto</label>
          <textarea id="noticia-conteudo" name="conteudo" required minLength={20} maxLength={20000} rows={14} defaultValue={noticia?.conteudo} />
          <p className="campo__dica">Deixe uma linha em branco entre os parágrafos. Os vídeos são adicionados depois de salvar.</p>
        </div>
        <label className="admin-check">
          <input type="checkbox" name="publicada" defaultChecked={noticia?.publicada ?? false} />
          Publicada no site (desmarcada = rascunho, só o painel vê)
        </label>
      </fieldset>
      <button type="submit" className="btn btn--primario">
        {noticia ? "Salvar notícia" : "Criar notícia"}
      </button>
    </form>
  );
}
