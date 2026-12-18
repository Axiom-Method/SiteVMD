import type { Metadata } from "next";
import Image from "next/image";
import type { CSSProperties } from "react";
import { notFound } from "next/navigation";
import { CardFifa } from "@/components/atletas/CardFifa";
import { NumerosTemporada } from "@/components/atletas/Estatisticas";
import { GaleriaVideos } from "@/components/atletas/GaleriaVideos";
import { FundoEsportivo } from "@/components/home/FundoEsportivo";
import { DadosEstruturados } from "@/components/seo/DadosEstruturados";
import { ButtonLink } from "@/components/ui/Button";
import { Holofote } from "@/components/ui/Holofote";
import { Icone } from "@/components/ui/Icone";
import { Destaque } from "@/components/ui/Destaque";
import { Revelar } from "@/components/ui/Revelar";
import { buscarPerfil } from "@/constants/atletas-perfil";
import { linkWhatsApp } from "@/constants/site";
import { iniciais } from "@/lib/utils";
import { alternativas, localizar } from "@/i18n/config";
import { LinkIdioma } from "@/i18n/cliente";
import { preencher } from "@/i18n/formatar";
import { obterTextos } from "@/i18n/servidor";
import { numerosDoAtleta } from "@/services/estatistica.service";
import { funcaoAtleta, semFuncao, traduzirCategoria, traduzirValor } from "@/i18n/valores";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const atleta = await buscarPerfil(slug);
  const { idioma, t } = await obterTextos();
  if (!atleta) return { title: t.perfil.naoEncontrado };
  // Nome + posição + esporte no título e na descrição: é o que se pesquisa ("Fulano atacante futebol")
  const posicao = traduzirValor(t, "posicoes", atleta.posicao);
  const esporte = atleta.esporte && atleta.esporte !== "Outra" ? traduzirValor(t, "modalidades", atleta.esporte) : "";
  const detalhes = [posicao, esporte].filter(Boolean).join(", ");
  const descricao = atleta.posicao
    ? preencher(t.perfil.metaDescricao, {
        nome: atleta.nome,
        posicao: posicao.toLowerCase(),
        categoria: traduzirCategoria(t, atleta.categoria),
        clube: atleta.clube,
      })
    : `${atleta.nome} · ${atleta.clube}`;
  return {
    title: detalhes ? `${atleta.nome} – ${detalhes}` : atleta.nome,
    description: esporte ? `${esporte} · ${descricao}` : descricao,
    alternates: alternativas(idioma, `/atletas/${atleta.slug}`),
    openGraph: { type: "profile", title: `${atleta.nome} | VMD`, images: [imagemPrevia(atleta.slug, atleta.foto, t.perfil.imagemAlt)] },
  };
}

// Prévias fixas em public/images/og (geradas uma vez pelo antigo opengraph-image, que pesava ~650 KB no Worker).
// shortcut: atleta novo não tem PNG próprio e usa a foto (ou a prévia do site); gerar o PNG dele se fizer falta.
const PREVIAS = new Set("anna-julia bernardo choco coutinho dani-cunha davi-major drika fernando-nassar giovanna-karine guilherme-alves jeffinho joao-urmann juninho leo-luiz luizinho pedro-vinicius renan renato-osorio ronald ruan-silvestre susan-gomes thalles-lima vanessa victor-bolt vini william-bolt".split(" "));

function imagemPrevia(slug: string, foto: string | null | undefined, alt: string) {
  if (PREVIAS.has(slug)) return { url: `/images/og/${slug}.png`, width: 1200, height: 630, alt };
  return { url: foto ?? "/images/og-vmd.png", alt };
}

export default async function PerfilAtletaPage({ params }: Props) {
  const { slug } = await params;
  // Só atletas publicados (atleta.service)
  const atleta = await buscarPerfil(slug);
  if (!atleta) notFound();
  const { idioma, t } = await obterTextos();
  // Números vêm do banco (editados no painel admin); sem banco, os de exemplo
  const numeros = await numerosDoAtleta(atleta);

  const posicao = traduzirValor(t, "posicoes", atleta.posicao);
  const categoria = traduzirCategoria(t, atleta.categoria);
  const funcao = funcaoAtleta(t, atleta.posicao, atleta.categoria);
  // Linha de identificação acima do nome: posição e esporte (o número da camisa vai num selo ao lado)
  const meta = [posicao, traduzirValor(t, "modalidades", atleta.esporte)].filter(Boolean).join(" · ");
  // Nome: primeiro nome mais leve, o resto em negrito. O tamanho acompanha a maior palavra (--letras),
  // para nenhuma palavra ser quebrada no meio; nomes longos quebram entre palavras, equilibrados.
  const [primeiroNome, ...resto] = atleta.nome.split(" ");
  const sobrenome = resto.join(" ");
  const letras = Math.max(...atleta.nome.split(" ").map((p) => p.length), 5);
  const mensagem = preencher(semFuncao(t.perfil.mensagem, funcao), { nome: atleta.nome, posicao, categoria });

  return (
    <>
      <DadosEstruturados
        dados={{
          "@type": "Person",
          name: atleta.nome,
          url: `${process.env.APP_URL ?? "http://localhost:3000"}${localizar(idioma, `/atletas/${atleta.slug}`)}`,
          image: atleta.foto ? new URL(atleta.foto, process.env.APP_URL ?? "http://localhost:3000").href : undefined,
          description: atleta.bio,
          jobTitle: funcao || undefined,
          height: atleta.alturaCm ? { "@type": "QuantitativeValue", value: atleta.alturaCm, unitCode: "CMT" } : undefined,
          nationality: atleta.nacionalidade,
          memberOf: { "@type": "SportsTeam", name: atleta.clube, sport: atleta.esporte },
        }}
      />
      <Holofote />

      {/* Topo: identificação; abaixo, a foto à esquerda e os números (grade 2x2) à direita; depois os vídeos */}
      <section className="atleta" aria-labelledby="perfil-nome">
        <div className="container">
          <LinkIdioma href="/atletas" className="perfil__voltar">
            <span aria-hidden="true">←</span> {t.perfil.voltar}
          </LinkIdioma>

          <Revelar className="atleta__texto">
              <p className="atleta__meta">
                {atleta.numero !== undefined && (
                  <span className="atleta__numero">
                    <span className="sr-only">{t.perfil.ficha.camisa} </span>
                    <span aria-hidden="true">#</span>
                    {atleta.numero}
                  </span>
                )}
                <span>{meta || t.perfil.atletaPadrao}</span>
              </p>
              <h1 id="perfil-nome" className="atleta__nome" style={{ "--letras": letras } as CSSProperties}>
                {sobrenome ? (
                  <>
                    <span className="atleta__primeiro">{primeiroNome}</span> <span className="atleta__sobrenome">{sobrenome}</span>
                  </>
                ) : (
                  <span className="atleta__sobrenome">{primeiroNome}</span>
                )}
              </h1>
              {atleta.bio && <p className="atleta__bio">{atleta.bio}</p>}

              <div className="acoes">
                <ButtonLink href={linkWhatsApp(mensagem)} className="btn--seta">
                  {t.perfil.interesse}
                  <Icone nome="seta" className="btn__seta" />
                </ButtonLink>
                {atleta.videos.length > 0 && (
                  <ButtonLink href="#videos" variant="contorno">
                    {t.perfil.verVideos}
                  </ButtonLink>
                )}
              </div>
          </Revelar>

          {/* Painel: foto grande à esquerda, números da temporada em grade 2x2 à direita */}
          <div className="atleta__painel">
            <figure className="atleta__foto">
              {atleta.foto ? (
                <Image src={atleta.foto} alt={atleta.nome} fill priority sizes="(max-width: 900px) 92vw, 640px" className="atleta__img" />
              ) : (
                <span className="atleta__iniciais" aria-hidden="true">
                  {iniciais(atleta.nome)}
                </span>
              )}
            </figure>

            {/* Números da temporada (sem notas/atributos: o site não compara atletas por nota) */}
            <div className="atleta__numeros" aria-labelledby="numeros">
              <h2 id="numeros" className="atleta__rotulo">
                {preencher(t.perfil.temporada, { ano: numeros.temporada })}
              </h2>
              {/* Um bloco por número configurado no painel (/admin/numeros) para o esporte/posição do atleta */}
              <NumerosTemporada estatisticas={numeros.estatisticas} />
            </div>
          </div>
        </div>
      </section>

      {/* Vídeos: faixa larga logo abaixo da foto e dos números (sem vídeos, mostra o aviso da galeria) */}
      <section id="videos" className="secao atleta__videos" aria-labelledby="videos-titulo">
        <FundoEsportivo tipo="raias" />
        <div className="container">
          <Revelar>
            <p className="eyebrow">{t.perfil.videosEyebrow}</p>
            <h2 id="videos-titulo" className="titulo-secao">
              <Destaque a={t.perfil.videosA} b={t.perfil.videosB} />
            </h2>
          </Revelar>
          <GaleriaVideos videos={atleta.videos} />
        </div>
      </section>

      {atleta.conquistas.length > 0 && (
        <section className="secao" aria-labelledby="conquistas-titulo">
          <div className="container">
            <h2 id="conquistas-titulo" className="titulo-secao titulo-secao--pequeno">
              {t.perfil.conquistas}
            </h2>
            <ul className="conquistas">
              {atleta.conquistas.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {/* Cartinha do atleta e o contato intermediado pela VMD */}
      <section className="atleta-contato" aria-labelledby="contato-titulo">
        <div className="container atleta-contato__grade">
          <CardFifa atleta={atleta} />
          <Revelar className="atleta-contato__texto">
            <h2 id="contato-titulo" className="titulo-secao titulo-secao--pequeno">
              {t.perfil.contatoTitulo}
            </h2>
            <p className="perfil__aviso">{t.perfil.aviso}</p>
            <div className="acoes">
              <ButtonLink href={linkWhatsApp(mensagem)} className="btn--seta">
                {t.perfil.interesse}
                <Icone nome="seta" className="btn__seta" />
              </ButtonLink>
            </div>
          </Revelar>
        </div>
      </section>
    </>
  );
}
