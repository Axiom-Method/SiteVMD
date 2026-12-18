import type { Metadata } from "next";
import { AtletasDestaque } from "@/components/home/AtletasDestaque";
import { ComoFunciona } from "@/components/home/ComoFunciona";
import { CtaFinal } from "@/components/home/CtaFinal";
import { Diferenciais } from "@/components/home/Diferenciais";
import { FaixaLetreiro } from "@/components/home/FaixaLetreiro";
import { Hero } from "@/components/home/Hero";
import { QuemSomos } from "@/components/home/QuemSomos";
import { Servicos } from "@/components/home/Servicos";
import { TecnicosOlheiros } from "@/components/home/TecnicosOlheiros";
import { DadosEstruturados } from "@/components/seo/DadosEstruturados";
import { Holofote } from "@/components/ui/Holofote";
import { listarAtletas } from "@/services/atleta.service";
import { SITE } from "@/constants/site";
import { alternativas } from "@/i18n/config";
import { obterTextos } from "@/i18n/servidor";

export async function generateMetadata(): Promise<Metadata> {
  const { idioma, t } = await obterTextos();
  return {
    // absolute: sem o sufixo "| VMD" do template (o título já começa com a marca)
    title: { absolute: t.meta.titulo },
    alternates: alternativas(idioma, "/"),
    description: t.meta.descricao,
  };
}

export default async function Home() {
  const { t } = await obterTextos();
  // Só atletas publicados (banco) ou a lista de src/constants (sem banco).
  const atletas = await listarAtletas();

  return (
    <>
      <DadosEstruturados
        dados={{
          "@type": "Organization",
          name: t.meta.nomeSite,
          url: process.env.APP_URL ?? "http://localhost:3000",
          logo: `${process.env.APP_URL ?? "http://localhost:3000"}/images/og-vmd.png`,
          description: t.meta.descricao,
          sameAs: SITE.instagram ? [SITE.instagram] : undefined,
          knowsAbout: ["Futebol", "Futsal", "Vôlei", "Basquete", "Handebol", "Marketing esportivo", "Assessoria de atletas"],
          contactPoint: { "@type": "ContactPoint", telephone: `+${SITE.whatsapp}`, contactType: "customer service", availableLanguage: ["Portuguese", "English", "Spanish", "Italian"] },
        }}
      />
      <Holofote />
      <Hero />
      <FaixaLetreiro />
      <QuemSomos />
      <AtletasDestaque atletas={atletas} />
      <ComoFunciona />
      <Servicos />
      <TecnicosOlheiros />
      <Diferenciais />
      <CtaFinal />
    </>
  );
}
