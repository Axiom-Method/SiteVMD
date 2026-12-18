import type { Metadata } from "next";
import { exigirAdmin } from "@/lib/auth";
import Link from "next/link";
import { db } from "@/lib/db";
import { Aviso } from "../Aviso";

export const metadata: Metadata = { title: "Notícias" };

const data = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeZone: "America/Sao_Paulo" });

export default async function NoticiasAdmin({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  await exigirAdmin(); // em cada página: o layout não roda de novo ao navegar pelo menu
  const busca = await searchParams;
  const noticias = await db.noticia.findMany({
    orderBy: { criadoEm: "desc" },
    select: { id: true, slug: true, titulo: true, publicada: true, publicadaEm: true, criadoEm: true, _count: { select: { videos: true } } },
  });

  return (
    <>
      <h1 className="admin__titulo">Notícias</h1>
      <p className="admin__texto">Notícias publicadas aparecem na página Notícias do site. Rascunhos ficam só aqui.</p>
      <Aviso ok={busca.ok} erro={busca.erro} />
      <p>
        <Link href="/admin/noticias/nova" className="btn btn--primario btn--sm">
          Nova notícia
        </Link>
      </p>

      {noticias.length === 0 ? (
        <p className="vazio">Nenhuma notícia ainda.</p>
      ) : (
        <table className="admin-tabela admin-form__largo">
          <thead>
            <tr>
              <th scope="col">Título</th>
              <th scope="col">Situação</th>
              <th scope="col">Data</th>
              <th scope="col">Vídeos</th>
            </tr>
          </thead>
          <tbody>
            {noticias.map((n) => (
              <tr key={n.id}>
                <td>
                  <Link href={`/admin/noticias/${n.id}`}>{n.titulo}</Link>
                </td>
                <td>{n.publicada ? "Publicada" : "Rascunho"}</td>
                <td>{data.format(n.publicadaEm ?? n.criadoEm)}</td>
                <td>{n._count.videos}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
