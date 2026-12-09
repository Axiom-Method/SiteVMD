import type { Metadata } from "next";
import Link from "next/link";
import { FormNoticia } from "@/components/admin/noticias/FormNoticia";
import { Aviso } from "../../Aviso";
import { criarNoticia } from "../acoes";

export const metadata: Metadata = { title: "Nova notícia" };

export default async function NovaNoticia({ searchParams }: { searchParams: Promise<{ erro?: string }> }) {
  const busca = await searchParams;
  return (
    <>
      <p className="admin__voltar">
        <Link href="/admin/noticias">← Notícias</Link>
      </p>
      <h1 className="admin__titulo">Nova notícia</h1>
      <Aviso erro={busca.erro} />
      <FormNoticia acao={criarNoticia} />
    </>
  );
}
