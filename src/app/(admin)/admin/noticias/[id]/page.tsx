import type { Metadata } from "next";
import { exigirAdmin } from "@/lib/auth";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ConfirmarExclusao } from "@/components/admin/ConfirmarExclusao";
import { FormNoticia } from "@/components/admin/noticias/FormNoticia";
import { SecaoVideos } from "@/components/admin/videos/SecaoVideos";
import { db } from "@/lib/db";
import { Aviso } from "../../Aviso";
import { excluirNoticia, salvarNoticia } from "../acoes";

export const metadata: Metadata = { title: "Editar notícia" };

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; erro?: string }> };

export default async function EditarNoticia({ params, searchParams }: Props) {
  await exigirAdmin(); // em cada página: o layout não roda de novo ao navegar pelo menu
  const [{ id }, busca] = await Promise.all([params, searchParams]);
  const noticia = await db.noticia.findUnique({ where: { id } });
  if (!noticia) notFound();

  return (
    <>
      <p className="admin__voltar">
        <Link href="/admin/noticias">← Notícias</Link>
      </p>
      <h1 className="admin__titulo">{noticia.titulo}</h1>
      <p className="admin__texto">
        {noticia.publicada ? (
          <>
            Publicada ·{" "}
            <Link href={`/noticias/${noticia.slug}`} target="_blank">
              ver no site
            </Link>
          </>
        ) : (
          "Rascunho: ainda não aparece no site."
        )}
      </p>
      <Aviso ok={busca.ok} erro={busca.erro} />

      <nav className="admin-indice" aria-label="Partes da página">
        <a href="#texto">Texto</a>
        <a href="#videos">Vídeos</a>
      </nav>

      <section id="texto" className="admin-secao" aria-label="Texto">
        <FormNoticia acao={salvarNoticia} noticia={noticia} />
      </section>

      <SecaoVideos noticiaId={noticia.id} voltar={`/admin/noticias/${noticia.id}`} />

      <form action={excluirNoticia} className="admin-form__largo">
        <input type="hidden" name="id" value={noticia.id} />
        <ConfirmarExclusao rotulo="Excluir notícia" mensagem="Excluir esta notícia e os vídeos dela? Não dá para desfazer." />
      </form>
    </>
  );
}
