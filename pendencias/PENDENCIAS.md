# Pendências do SiteVMD

Tudo aqui foi combinado e adiado. Fazer numa branch nova, explicando antes de alterar.
Sem Docker no PC: testar com `npm run dev` + banco do Neon.

## 1. Vídeos e notícias no painel ADM
Hoje são páginas "em construção": `/admin/noticias`, `/admin/noticias/nova`, `/admin/noticias/[id]`, `/admin/atletas/[id]/videos`.

- **Tabela `Noticia`:** id, slug (único), titulo, resumo, conteudo (HTML limpo com `sanitize-html.ts`), capa, status (RASCUNHO/PUBLICADO), publicadaEm, atletaSlug (opcional), autorId, criadoEm, atualizadoEm.
- **Tabela `Video`:** noticiaId e/ou atletaSlug, titulo, tipo (gol/lance/melhores-momentos), origem (youtube/vimeo/arquivo), id ou chave do arquivo, tamanho, data.
- **Vídeo por link** (YouTube não listado ou Vimeo): é o padrão e não ocupa espaço. Validar com `src/security/video-url.ts`.
- **Vídeo por arquivo:** vai para o **Cloudflare R2** (10 GB grátis, sem cobrança por quem assiste).
  - O envio vai direto do navegador para o R2, com URL assinada pelo servidor. Nunca passa pelo Next.
  - O vídeo nunca vai para o banco.
- **Aviso de limite, só para o ADM** (no início do painel):
  - 80% do limite: aviso amarelo.
  - 95% do limite: aviso vermelho e envio de arquivo bloqueado.
- **Site público:** a galeria do atleta e as notícias passam a ler do banco. Sem banco, continuam usando `src/constants/noticias.ts`.
- **CSP:** liberar o domínio do R2 em `media-src` (`src/security/headers.ts`).
- **Menu do painel:** adicionar "Notícias".
- **Cuidados:**
  - Direitos de imagem de lances transmitidos na TV.
  - Autorização dos responsáveis para vídeos de menores (`docs/lgpd.md`).

## 2. Esconder o /login do público
- Mover o login para um caminho secreto definido em variável de ambiente (ex.: `ADMIN_PATH`).
- O `/login` passa a mostrar 404.
- Tirar o `/login` do `robots.txt` (`src/app/robots.ts`): o robots é público e entrega o caminho.
- Manter: `noindex`, bloqueio após 5 erros e sessão conferida no servidor.

## 3. Corrigir `npm run admin:criar`
O `tsx` não lê o `.env`. No `package.json`:
`"admin:criar": "tsx --env-file=.env scripts/criar-admin.ts"`

## 4. Desempenho e deploy
- Deixar as páginas de atletas e notícias em cache (`revalidate`) e regerar só quando o ADM salvar (`revalidatePath`). Isso evita esperar o Neon acordar.
- Deploy na Vercel; na Cloudflare ficam domínio, DNS e R2.
- Se um dia for tudo para a Cloudflare, resolver antes:
  - O `sharp` não roda na Cloudflare.
  - O Prisma precisa do adaptador do Neon.
  - O servidor tem limite de ~3 MB no plano grátis.
- Usar um banco separado no Neon para produção.
