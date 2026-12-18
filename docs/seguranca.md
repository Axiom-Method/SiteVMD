# Segurança

Resumo do que protege o site e o painel, e onde está no código. Atualizado em 17/12/2026.

## Painel admin

- **Endereço do login**: com `ADMIN_PATH` definido, o login só abre em `/<ADMIN_PATH>`. `/login` e `/admin` sem
  sessão respondem 404, e o `robots.txt` não cita o login (`src/lib/caminho-login.ts`, `src/middleware.ts`).
- **Acesso**: `/admin/*` e `/api/admin/*`. O middleware barra quem não tem o cookie de sessão (404 ou 401). A
  validação de verdade é no servidor: **cada página e cada server action** chamam `exigirAdmin()`
  (`src/lib/auth.ts`), que confere a sessão no banco e a verificação em duas etapas. Não basta o layout: ao navegar
  pelo menu o Next reaproveita o layout sem rodá-lo de novo. Página nova no painel = `await exigirAdmin()` no início.
- **Senhas**: scrypt (N=2^15, r=8, p=1, sal de 16 bytes), comparação em tempo constante (`src/lib/senha.ts`).
  A senha só é digitada no `npm run admin:criar`; não fica em arquivo, variável de ambiente ou log.
- **Verificação em duas etapas obrigatória** (`src/lib/totp.ts`, tela *Minha conta*): código de 6 números do Google
  Authenticator, Microsoft Authenticator ou outro app (TOTP, RFC 6238). Sem ela ativa, o painel só abre a tela de
  ativar; nenhuma outra página, ação ou envio de vídeo funciona. Ao ativar, as outras sessões do admin caem (quem
  tinha só a senha perde o acesso). Código errado conta como senha errada e o mesmo código não vale duas vezes.
  Trocar de celular exige um código do celular atual. Perdeu o celular: `npm run admin:criar` com o e-mail redefine
  a senha e desliga a verificação, e o ADM ativa de novo no primeiro acesso.
- **Sessão**: token aleatório de 32 bytes no cookie; o banco guarda só o SHA-256 dele. Cookie `httpOnly`,
  `SameSite=Lax`, `Secure` e prefixo `__Host-` em produção. Expira em 8 horas. "Sair" apaga a sessão no banco.
  Redefinir a senha derruba todas as sessões do admin.
- **Força bruta**: 5 erros seguidos (senha ou código) bloqueiam a conta por 15 minutos. A mensagem de erro é sempre
  a mesma e, sem conta, a senha é conferida contra um hash falso: nem o texto nem o tempo de resposta revelam se o
  e-mail existe ou qual parte errou.
- **CSRF**: as server actions do Next só aceitam chamadas da própria origem; o cookie é `SameSite=Lax`. A rota de
  envio de vídeo (`/api/admin/videos`) confere o cabeçalho `Origin`.
- **Redirecionamento**: depois do login e das ações só volta para caminhos `/admin/...` (sem open redirect).
- **Auditoria**: login, falhas, bloqueios, verificação em duas etapas e toda alteração ficam em `LogAuditoria`
  com admin, alvo, detalhes e IP. Os últimos registros aparecem no início do painel.

## Limite de pedidos por IP (duas camadas)

1. **Cloudflare (antes do Worker)**: regra de *rate limiting* no painel da Cloudflare (passo a passo em
   `docs/deploy-cloudflare.md`). Pedido barrado ali não gasta requisição do Worker nem leitura do R2.
2. **Código** (`src/security/rate-limit.ts`, chamado no `src/middleware.ts`):
   - envio do formulário de login: 10 por minuto por IP;
   - rotas `/api` (fotos, vídeos, envio de vídeo): 120 por minuto por IP;
   - acima disso, 429 com `Retry-After: 60`, antes de tocar no banco.

   Na Cloudflare usa o limitador nativo dos Workers (bindings `LIMITE_LOGIN` e `LIMITE_API` no `wrangler.jsonc`;
   conta por datacenter, é aproximado). No `npm run dev`, conta em memória com os mesmos números.
   Para mudar os números, mudar em `LIMITES` e no `wrangler.jsonc`.

O IP vem de `cf-connecting-ip`, que a Cloudflare define e o visitante não consegue forjar.

## Site público

- **Cabeçalhos** (`src/security/headers.ts`): CSP com nonce por requisição (só roda script marcado pelo próprio
  site), `frame-ancestors 'none'`, HSTS, `nosniff`, `Referrer-Policy`, `Permissions-Policy` sem câmera,
  microfone, localização e pagamento.
- **Vídeos por link** (`src/security/video-url.ts`): só YouTube e Vimeo; guarda só o ID validado e monta o
  endereço do player no servidor. O iframe só abre `youtube-nocookie.com` e `player.vimeo.com`.
- **Arquivos enviados pelo painel**: fotos conferidas no servidor (JPEG de verdade, tamanho, sem EXIF/GPS:
  `src/lib/imagem-processor.ts`); vídeos com tipo (mp4/webm/mov), até 50 MB e 45 s, recusados com o armazenamento
  em 95%. Ficam no R2 e são servidos pelo próprio domínio (`/api/imagens`, `/api/videos`).
- **Notícias**: texto puro (linha em branco = parágrafo). Não há HTML vindo do painel, então não há como injetar
  script por uma notícia.
- **Formulário de cadastro**: não grava nada no site; só monta a mensagem e abre o WhatsApp de quem preenche.
- **Buscadores**: `/admin` e `/api/` estão fora do `robots.txt`; as páginas do painel têm `noindex`.

## Segredos

- `.env` nunca vai para o Git (`.gitignore`). Na Cloudflare, os valores ficam em `wrangler secret put`.
- `DATABASE_URL` e `ADMIN_PATH` são segredos; a chave da verificação em duas etapas fica no banco e no celular
  do ADM.

## Dependências

- Conferir com `npm audit --omit=dev` antes de cada publicação; aplicar `npm audit fix` (sem `--force`).
- Avisos que ficaram em 17/12/2026 e por quê:
  - `zod` 3: a correção só existe no zod 4 (troca grande de API). Risco baixo aqui: os formulários do painel só
    aceitam texto com tamanho máximo e o corpo das ações é limitado a 10 MB (`next.config.ts`), e só ADM logado chega
    nelas. Migrar para o zod 4 numa mudança separada.
  - `postcss` (dentro do Next), `terser` (dentro do OpenNext) e `prisma` (ferramenta de linha de comando): usados só
    no build ou no terminal, não rodam no site publicado. A correção exige trocar de versão principal (Next 16,
    Prisma 7).

## Pendências

- Papéis/permissões diferentes entre admins e gestão de admins pelo painel (hoje é pelo `admin:criar`).
- Migrar para o zod 4 (ver Dependências).
- Copiar as fotos antigas do banco para o R2 (ver `pendencias/PENDENCIAS.md`).
