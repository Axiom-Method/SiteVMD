# Deploy na Cloudflare (Workers)

O site roda inteiro num Worker da Cloudflare, gerado pelo OpenNext (`@opennextjs/cloudflare`).
O banco continua no Neon (PostgreSQL); o Prisma fala com ele pelo adaptador `@prisma/adapter-neon`.

## Plano

Sem o `next/og` (prévias de link viraram PNG fixos), o Worker tem **2.393 KiB compactado** (medido em 06/12/2026),
abaixo dos 3 MB que eram o limite do plano grátis: o tamanho cabe no **Workers Free**. Limites atuais em `docs/arquitetura.md`.

O que pode não caber é o processamento: o grátis permite **10 ms de CPU por requisição**, e as páginas são montadas
na hora, com consulta ao banco. Isso ainda não foi medido em produção. Depois do deploy, conferir em
*Workers & Pages → sitevmd → Metrics*; se houver erros por limite de CPU, passar para o **Workers Paid**
(mínimo de US$ 5/mês por conta).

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
7. Proteção contra robôs e excesso de acessos (grátis; nomes dos menus podem mudar no painel):
   - *Security → Bots*: ligar o **Bot Fight Mode** e, se aparecer, **Block AI bots**.
   - *Security → WAF → Rate limiting rules → Create rule*: se o caminho começa com `/api/` **ou** o método é
     `POST`, mais de 100 pedidos em 10 segundos do mesmo IP → **Block** por 10 segundos (o plano grátis permite
     uma regra; os períodos disponíveis aparecem na tela). É a primeira barreira; a segunda está no código
     (`src/security/rate-limit.ts`, limites em `docs/seguranca.md`).
   - Depois de ligar o domínio: *Workers & Pages → sitevmd → Settings → Domains & Routes* e **desativar o
     `workers.dev`**. Ele não passa pelas regras do domínio e seria uma porta dos fundos.
   - *Manage Account → Billing → Notifications*: aviso de cobrança por e-mail (avisa, não bloqueia).
8. Primeiro acesso ao painel: o painel abre direto em *Minha conta* e só libera o resto depois de ativar a
   **verificação em duas etapas** com o app autenticador do celular. Cada ADM ativa a sua.
9. Imagens: o `next/image` usa o Cloudflare Images pelo binding `IMAGES` (`wrangler.jsonc`).
   A cota grátis é de 5.000 transformações únicas por mês. No plano grátis, passar disso **não é cobrado**: as
   transformações novas dão erro (`9422`) até virar o mês, e as que já estão em cache continuam abrindo. No Images pago,
   são US$ 0,50 por 1.000 extras ([preços](https://developers.cloudflare.com/images/pricing/), conferido em 18/12/2026).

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
- Cópia das fotos antigas do banco para o R2 (está em `pendencias/PENDENCIAS.md`).
