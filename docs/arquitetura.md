# Arquitetura e infraestrutura

Tudo em plano grátis. Limites conferidos nas páginas oficiais em **06/12/2026**: confira de novo antes de decidir algo, eles mudam.

## Quem faz o quê

```
Visitante ──► Cloudflare DNS (domínio) ──► Worker "sitevmd" (Next.js via OpenNext)
                                              │
                                              ├──► Neon (PostgreSQL): atletas, números, ADMs, sessões, fotos*
                                              ├──► R2 (planejado): vídeos e fotos enviados pelo painel
                                              └──► YouTube / Vimeo: vídeos por link (só o ID fica no banco)
```
\* Hoje as fotos ficam no banco (tabela `Imagem`); a ida para o R2 está em `pendencias/PENDENCIAS.md`.

| Peça | Serviço | Configuração |
|---|---|---|
| Site, painel e API | Cloudflare Workers | `wrangler.jsonc`, `open-next.config.ts`, passo a passo em `docs/deploy-cloudflare.md` |
| Domínio e DNS | Cloudflare | painel da Cloudflare |
| Banco | Neon (PostgreSQL) | `DATABASE_URL`; Prisma pelo `@prisma/adapter-neon` (`src/lib/db.ts`) |
| Mídia (planejado) | Cloudflare R2 | bucket com subdomínio próprio (ex.: `midia.<dominio>`) |
| Vídeos por link | YouTube / Vimeo | validados em `src/security/video-url.ts` |
| Prévias de link | PNG fixos em `public/images/` | não usam o Worker |

## Onde ficam os segredos
- No PC: `.env` (nunca vai para o GitHub; modelo em `.env.example`).
- Na Cloudflare: `npx wrangler secret put DATABASE_URL` (e os demais, ver `docs/deploy-cloudflare.md`).

## Limites dos planos grátis

**Cloudflare Workers (Free)**
- 100 mil requisições por dia (volta à meia-noite UTC; acima disso, erro 1027).
- 10 ms de CPU por requisição; 50 subrequisições por requisição; 128 MB de memória.
- Tamanho: a página de limites (06/12/2026) fala em 64 MiB sem compactar e diz que não há limite compactado.
  O limite antigo de 3 MB compactado era o que motivava reduzir o Worker; o nosso tem **2.393 KiB compactado** (medido em 06/12/2026).
- Workers Paid: US$ 5/mês (mínimo por conta), 10 milhões de requisições/mês e 30 milhões de ms de CPU incluídos;
  acima, US$ 0,30 por milhão de requisições e US$ 0,02 por milhão de ms de CPU (conferido em 17/12/2026).

**Neon (Free)**
- 1 GB por projeto; ao passar, **as gravações são bloqueadas**.
- 100 CU-horas por projeto por mês e 5 GB de transferência; ao esgotar, o banco é suspenso até o mês seguinte (os dados ficam).
- Dorme após 5 min sem uso (não dá para desligar no Free); acorda em algumas centenas de milissegundos.
  Esperar mais não evita isso; o que alivia é o cache das páginas (`revalidate`), para o visitante não depender do banco.
- 10 branches por projeto: usar uma branch separada para produção.
- Plano pago mais barato (Launch): sem mensalidade mínima, US$ 0,106 por CU-hora e US$ 0,35 por GB-mês
  (conferido em 17/12/2026). Evita o banco suspenso ao esgotar as CU-horas.

**Cloudflare R2 (Free, por mês)**
- 10 GB guardados, 1 milhão de gravações, 10 milhões de leituras; **saída grátis**.
- Acima: US$ 0,015/GB-mês até 31/12/2026 e **US$ 0,0185/GB-mês a partir de 01/01/2027** (contas que já pagam
  ficam em 0,015 até 15/03/2027); gravações US$ 4,50 por milhão; leituras US$ 0,36 por milhão (conferido em 17/12/2026).
- Fotos e vídeos ficam numa cópia na borda da Cloudflare por 1 dia (`src/lib/cache-borda.ts`): cada arquivo é lido do
  R2 uma vez por datacenter, não uma vez por visita.
- Envio em uma parte: até ~5 GiB por arquivo.
- Se precisa de cartão: a página de preços não diz; conferir ao criar o bucket.

**Cloudflare Registrar**
- Cobra o preço de custo do domínio, sem margem. Suporte a `.com.br` não confirmado na página.

### O que são CU-horas (Neon)
CU = unidade de computação (1 CU ≈ 1 vCPU e 4 GB de RAM). Conta só enquanto o banco está **acordado**:
banco de 0,25 CU acordado 1 hora = 0,25 CU-hora. O Free dá 100 CU-horas por mês por projeto.
- Acordado o mês inteiro (0,25 CU × 730 h) ≈ 182 CU-horas: passa do limite. Por isso **não** manter o banco acordado com visitas automáticas.
- Site pequeno, acordando só quando alguém usa: estimativa de poucas dezenas de CU-horas por mês. Com cache das páginas, menos ainda.
- Se acabar, o banco fica suspenso até o mês seguinte (os dados ficam). Acompanhar o uso no painel do Neon.

## Vídeos
- Padrão: **link do YouTube** (não listado), que não ocupa espaço.
- Arquivo: **até 45 s e até 50 MB**, enviado pelo painel (`/api/admin/videos`) em fluxo para o R2 (`videos/<id>`) e tocado
  por `/api/videos/<id>`. Com 10 GB cabem pelo menos ~200 clipes.
- O início do painel mostra o uso do R2 (fotos + vídeos). 80%: aviso; 95%: envio de arquivo bloqueado. Só o ADM vê.

## Plano B: Cloudflare D1 no lugar do Neon
Conferido em 08/12/2026 ([limites](https://developers.cloudflare.com/d1/platform/limits/) · [preços](https://developers.cloudflare.com/d1/platform/pricing/) · [importar/exportar](https://developers.cloudflare.com/d1/best-practices/import-export-data/) · [docs](https://developers.cloudflare.com/d1/)).

| | Neon (atual) | D1 |
|---|---|---|
| Tamanho | 1 GB | 500 MB por banco (5 GB somando até 10 bancos) |
| Uso medido por | 100 CU-horas/mês (tempo acordado) | 5 milhões de linhas lidas e 100 mil gravadas por dia (zera 00:00 UTC) |
| Parado | dorme após 5 min | não cobra; a página não fala em demora para acordar |
| Ao estourar | suspenso até o mês seguinte | consultas dão erro até o dia seguinte |
| Backup | branches | volta a qualquer minuto dos últimos 7 dias (Time Travel) |
| Tipo | PostgreSQL | SQLite |
| Consultas por requisição | sem limite | 50 |
| Linha máxima | — | 2 MB |

- O D1 não importa backup do Postgres: os dados precisam ser exportados e convertidos para SQLite.
- O código já é compatível no que importa: a única transação (`src/app/(admin)/admin/acoes.ts`) é em lista e não há SQL escrito à mão.
- Decisão: **ficar no Neon com cache das páginas**; o D1 só depois das fotos no R2 e se as CU-horas apertarem (pendência 7).

## Pontos de atenção
- Fotos no banco ocupam o 1 GB do Neon: é um dos motivos para levá-las ao R2.
- Vídeo nunca vai para o banco nem passa pelo Worker (envio direto do navegador para o R2).
- Avisar o ADM perto dos limites do R2 (pendência 1).

## Fontes
- Workers: [limites](https://developers.cloudflare.com/workers/platform/limits/) · [preços](https://developers.cloudflare.com/workers/platform/pricing/)
- DNS e domínios: [DNS](https://developers.cloudflare.com/dns/) · [planos](https://www.cloudflare.com/plans/) · [Registrar](https://www.cloudflare.com/products/registrar/) · [docs do Registrar](https://developers.cloudflare.com/registrar/)
- Neon: [plano Free](https://neon.com/docs/introduction/pro-plan) · [preços](https://neon.com/pricing) · [scale to zero](https://neon.com/docs/introduction/scale-to-zero)
- R2: [preços](https://developers.cloudflare.com/r2/pricing/) · [limites](https://developers.cloudflare.com/r2/platform/limits/) · [docs](https://developers.cloudflare.com/r2/) · [buckets públicos](https://developers.cloudflare.com/r2/buckets/public-buckets/) · [API S3](https://developers.cloudflare.com/r2/api/s3/api/)
