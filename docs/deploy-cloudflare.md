# Deploy na Cloudflare (Workers)

O site roda inteiro num Worker da Cloudflare, gerado pelo OpenNext (`@opennextjs/cloudflare`).
O banco continua no Neon (PostgreSQL); o Prisma fala com ele pelo adaptador `@prisma/adapter-neon`.

## Plano

Sem o `next/og` (prévias de link viraram PNG fixos), o Worker tem **2.393 KiB compactado** (medido em 06/12/2026),
abaixo dos 3 MB que eram o limite do plano grátis: o **Workers Free** basta. Limites atuais em `docs/arquitetura.md`.

## Primeira vez

1. Entrar na conta da Cloudflare pelo terminal (abre o navegador):
   ```
   npx wrangler login
   ```
2. Banco de produção separado no Neon (ver `pendencias/PENDENCIAS.md`). Aplicar as migrações nele,
   do seu computador, com a URL de produção no `.env`:
   ```
   npm run db:aplicar
   npm run db:seed
   ```
3. Bucket do R2 para as fotos do painel (uma vez; pede um cartão cadastrado na conta, mesmo no grátis):
   ```
   npx wrangler r2 bucket create sitevmd-midia
   ```
   No `npm run dev` o R2 é simulado no PC (pasta `.wrangler/`), sem conta.
4. Segredos do Worker (cada comando pede o valor; nunca ficam no código):
   ```
   npx wrangler secret put DATABASE_URL
   npx wrangler secret put APP_URL
   npx wrangler secret put ADMIN_PATH
   ```
   `ADMIN_PATH` é o endereço secreto do login (ex.: `entrar-vmd-7k2p`): o painel abre em
   `https://<dominio>/entrar-vmd-7k2p`, e `/login` e `/admin` sem sessão dão 404. Guarde esse endereço com a equipe.
   Os demais do `.env.example` (pagamento, captcha, e-mail) só quando essas partes forem ligadas.
   Variáveis `NEXT_PUBLIC_*` entram no build: precisam estar no `.env` de quem roda o deploy.
5. Publicar:
   ```
   npm run deploy
   ```
   O site fica em `https://sitevmd.<sua-conta>.workers.dev`.
6. Domínio: no painel da Cloudflare, *Workers & Pages → sitevmd → Settings → Domains & Routes →
   Add → Custom domain* e informar o domínio (o DNS já está na Cloudflare).
7. Imagens: o `next/image` usa o Cloudflare Images pelo binding `IMAGES` (`wrangler.jsonc`).
   A cota grátis é de 5.000 transformações únicas por mês; passando disso é cobrado.

## Dia a dia

- `npm run dev`: desenvolvimento normal (Node), como antes.
- `npm run preview`: gera o Worker e roda localmente no runtime da Cloudflare (porta 8787),
  para conferir antes de publicar. Usa o `.dev.vars` (formato do `.env`) para as variáveis.
- `npm run deploy`: gera e publica.
- `npm run upload`: gera e envia uma versão nova sem colocar no ar (para liberar depois no painel).

## O que mudou no código para rodar na Cloudflare

- `src/lib/db.ts`: no Worker, um cliente do Prisma por requisição, pelo adaptador do Neon
  (o Worker não deixa uma requisição usar a conexão de outra). No Node, continua um cliente só.
- `prisma/schema.prisma`: `previewFeatures = ["driverAdapters"]`.
- `src/lib/imagem-processor.ts`: saiu o `sharp` (não roda na Cloudflare). O navegador já reduz a foto
  para JPEG de até 2000 px; o servidor confere se é JPEG de verdade, lê o tamanho e remove os
  metadados (EXIF/GPS). As fotos novas ficam em JPEG (as antigas, em WebP, continuam valendo).
  Teste: `npx tsx --test tests/unit/imagem-processor.test.ts`.
- `next.config.ts`: `serverExternalPackages` do Prisma e `initOpenNextCloudflareForDev()`.
- Arquivos novos: `wrangler.jsonc`, `open-next.config.ts`, `public/_headers` (cache longo dos arquivos
  do `/_next/static`).

## Ainda não feito

- Cache incremental (ISR) em R2: hoje as páginas são todas dinâmicas, então não faz falta.
  Se usarem `revalidate`, ligar o `r2IncrementalCache` em `open-next.config.ts`.
- Envio de vídeos para o R2 (está em `pendencias/PENDENCIAS.md`).
