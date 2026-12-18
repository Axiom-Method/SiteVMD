# Pendências do SiteVMD

Tudo aqui foi combinado e adiado. Fazer numa branch nova, explicando antes de alterar.
Sem Docker no PC: testar com `npm run dev` + banco do Neon.

## 1. ~~Vídeos e notícias no painel ADM~~ (feito)
Como ficou (diferente do plano abaixo):
- Notícia em texto puro (linha em branco = parágrafo), sem HTML: não precisa de `sanitize-html`. Sem imagem de capa ainda.
- O arquivo de vídeo passa pelo Worker (`/api/admin/videos`) em fluxo até o R2, em vez de URL assinada: o Worker
  aceita até 100 MB por envio e o limite é 50 MB, e assim não precisa de chaves S3 nem de biblioteca nova.
- Vídeo toca por `/api/videos/<id>` (com Range), no mesmo domínio: a CSP não mudou.
- A duração (45 s) é medida no navegador; o servidor confere o tamanho e o valor informado.
- Uso do R2 aparece no início do painel; a partir de 95% o envio de arquivo fica bloqueado.

Plano original:
Hoje são páginas "em construção": `/admin/noticias`, `/admin/noticias/nova`, `/admin/noticias/[id]`, `/admin/atletas/[id]/videos`.

- **Tabela `Noticia`:** id, slug (único), titulo, resumo, conteudo (HTML limpo com `sanitize-html.ts`), capa, status (RASCUNHO/PUBLICADO), publicadaEm, atletaSlug (opcional), autorId, criadoEm, atualizadoEm.
- **Tabela `Video`:** noticiaId e/ou atletaSlug, titulo, tipo (gol/lance/melhores-momentos), origem (youtube/vimeo/arquivo), id ou chave do arquivo, tamanho, data.
- **Vídeo por link** (YouTube não listado ou Vimeo): é o padrão e não ocupa espaço. Validar com `src/security/video-url.ts`.
- **Vídeo por arquivo:** vai para o **Cloudflare R2** (10 GB grátis, sem cobrança por quem assiste).
  - O envio vai direto do navegador para o R2, com URL assinada pelo servidor. Nunca passa pelo Next.
  - O vídeo nunca vai para o banco.
  - **Limite: até 45 s e até 50 MB por vídeo**, conferidos no navegador antes de enviar (e de novo no servidor ao assinar o envio).
  - Na tela de vídeos do ADM: aviso fixo com esse limite e a recomendação de **preferir link do YouTube** (não ocupa espaço). A aba "Colar link do YouTube" vem selecionada.
- **Aviso de limite, só para o ADM** (no início do painel):
  - 80% do limite: aviso amarelo.
  - 95% do limite: aviso vermelho e envio de arquivo bloqueado.
- **Site público:** a galeria do atleta e as notícias passam a ler do banco. Sem banco, continuam usando `src/constants/noticias.ts`.
- **CSP:** liberar o domínio do R2 em `media-src` (`src/security/headers.ts`).
- **Menu do painel:** adicionar "Notícias".
- **Cuidados:**
  - Direitos de imagem de lances transmitidos na TV.
  - Autorização dos responsáveis para vídeos de menores (`docs/lgpd.md`).

## 2. ~~Esconder o /login do público~~ (feito: `ADMIN_PATH`)
- Mover o login para um caminho secreto definido em variável de ambiente (ex.: `ADMIN_PATH`).
- O `/login` passa a mostrar 404.
- Tirar o `/login` do `robots.txt` (`src/app/robots.ts`): o robots é público e entrega o caminho.
- Manter: `noindex`, bloqueio após 5 erros e sessão conferida no servidor.

## 3. ~~Corrigir `npm run admin:criar`~~ (feito)
O `tsx` não lê o `.env`. No `package.json`:
`"admin:criar": "tsx --env-file=.env scripts/criar-admin.ts"`

## 4. Desempenho e deploy
- **Decidido: tudo na Cloudflare** (site no Worker, domínio, DNS e R2). O `sharp` e o adaptador do Neon já foram resolvidos (`docs/deploy-cloudflare.md`).
  - Vercel descartada: o plano grátis não permite uso comercial e o Pro custa US$ 20/mês por pessoa.
  - HostGator descartada: a hospedagem compartilhada não roda Node; a VPS sai mais cara e exige cuidar do servidor.
- Cache das páginas: **adiado**. O layout raiz chama `connection()` para a CSP com nonce, então toda página é dinâmica
  e `revalidate` não tem efeito. Para cachear seria preciso trocar a CSP com nonce por hashes, ou cachear as consultas
  (`unstable_cache`) com o cache incremental do OpenNext ligado (R2 + tag cache). Custo atual: algumas centenas de ms
  na primeira visita depois de o Neon dormir.
- Ligar o Smart Placement no `wrangler.jsonc` (`"placement": { "mode": "smart" }`): o Worker roda perto do Neon e as consultas ficam mais rápidas.
- Usar um banco separado no Neon para produção.
- Apagar o `middleware.ts` da raiz (só tem um TODO; o que vale é o `src/middleware.ts`).
- CI (`.github/workflows/ci.yml`) só tem TODO: lint, testes e, se quiserem, deploy automático com `CLOUDFLARE_API_TOKEN`.

## 5. ~~Reduzir o Worker para caber no plano grátis (3 MB)~~ (feito: 2.393 KiB, PR #15)
Medido em 04/12/2026 (`wrangler deploy --dry-run`): **3.151 KiB compactado**, acima do limite de 3 MB.

| Parte | Compactado |
|---|---|
| Código do servidor (Next + React + páginas + Prisma JS) | ~1.740 KB |
| Motor do Prisma (`query_engine_bg.wasm`) | ~885 KB |
| Imagens de prévia geradas na hora (`next/og`: resvg, yoga, satori, fonte) | ~650 KB |

**Fazer: trocar as imagens de prévia dinâmicas por fixas** (resultado esperado: ~2,5 MB, com ~500 KB de folga).
- Apagar `src/app/opengraph-image.tsx` e `src/app/(publico)/atletas/[slug]/opengraph-image.tsx` (são eles que puxam o `next/og`).
- Criar `public/images/og-vmd.png` (1200×630) com o visual atual (gerar uma vez com o site local e salvar).
- `src/app/layout.tsx`: `openGraph.images` aponta para `/images/og-vmd.png`.
- Perfil do atleta (`generateMetadata`): usar o campo `foto` do atleta; sem foto, a imagem fixa.
- Notícia: trocar `/opengraph-image` pela imagem fixa (ou a capa, quando as notícias forem para o banco).
- Depois: medir de novo e tirar a exigência do plano pago de `docs/deploy-cloudflare.md`.

O que muda para o público: só a prévia ao compartilhar o link. A do site fica num idioma só; a do atleta vira a foto dele (sem os números). O resto do site não muda.

Se o Worker passar de 3 MB de novo:
- Testar o Prisma sem o motor em Rust (`engineType = "client"`), mais leve. Não medido.
- Ou o Workers Paid (US$ 5/mês, até 10 MB).
- Card do atleta de volta: gerar o PNG quando o ADM salvar e guardar no R2 (a biblioteca pesada não fica no Worker).

## 6. Fotos dos atletas no R2 (feito em parte)
Feito: fotos novas vão para o R2 (binding `MIDIA`, `src/lib/storage.ts`) e saem pelo mesmo `/api/imagens/<id>`,
que procura primeiro no R2 (sem consultar o banco) e depois no banco (fotos antigas). Sem domínio público do bucket e sem mudar a CSP.
Falta: script para copiar as fotos antigas do banco para o R2 e esvaziar `dados` (libera espaço no Neon).

Plano original:
Hoje as fotos ficam no banco (tabela `Imagem`, campo `dados`) e saem por `/api/imagens/[id]`. Não pesam no Worker, mas:
- Ocupam o espaço do Neon (o plano grátis é pequeno).
- Cada foto sem cache roda o Worker e consulta o Neon (que pode estar dormindo).

Fazer junto com os vídeos (item 1), na mesma estrutura:
- Bucket no R2 com subdomínio próprio (ex.: `midia.<dominio>`) e binding no `wrangler.jsonc`.
- Envio pelo painel: o servidor confere a foto como hoje e grava no R2.
- Tabela `Imagem`: trocar `dados` por `chave` (migração). O site monta o endereço do R2 em vez de `/api/imagens/[id]`.
- Script para copiar as fotos já existentes do banco para o R2.
- Liberar o domínio do R2 na CSP (`src/security/headers.ts`).

Limites do R2 (conferir em cloudflare.com/plans/developer-platform):
- Grátis por mês: 10 GB, 1 milhão de gravações, 10 milhões de leituras, saída ilimitada.
- Acima: US$ 0,015 por GB por mês.
- Exige cartão cadastrado, mesmo no plano grátis.

## 7. Plano B: trocar o Neon pelo Cloudflare D1
Só se o painel do Neon mostrar as CU-horas perto de 100 por mês. Comparação em `docs/arquitetura.md`.
Ordem:
1. Fotos no R2 (item 6): o D1 grátis tem 500 MB por banco e no máximo 2 MB por linha.
2. Vídeos no R2 (item 1).
3. Migrar:
   - `prisma/schema.prisma` com `provider = "sqlite"` e o adaptador `@prisma/adapter-d1` em `src/lib/db.ts`.
   - Refazer as migrações para SQLite e aplicar pelo `wrangler d1`.
   - Copiar os dados: o D1 não importa backup do Postgres; exportar e converter, ou recadastrar.
   - Conferir as páginas contra o limite de 50 consultas por requisição.

## 8. Segurança e LGPD
- ~~Limite de pedidos por IP no código~~ (feito: `src/security/rate-limit.ts`).
- ~~Verificação em duas etapas no login~~ (feito: tela *Minha conta*; obrigatória desde 17/12/2026).
- ~~Apagar os esqueletos vazios de `src/security`~~ (feito).
- Na Cloudflare, quando o domínio estiver lá: regra de rate limiting, Bot Fight Mode, desativar o `workers.dev`
  (passo 7 de `docs/deploy-cloudflare.md`).
- Com a VMD e um advogado: revisar a política de privacidade, termo de uso de imagem dos atletas (pais assinam
  no caso de menores) e cláusula de LGPD no contrato de desenvolvimento (`docs/lgpd.md`).
