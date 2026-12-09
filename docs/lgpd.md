# LGPD

Resumo técnico para a equipe. **Não é parecer jurídico**: a política de privacidade e os contratos devem ser
revisados por um advogado.

## Quem é quem

| Quem | Papel na LGPD | Responde por |
|---|---|---|
| **VMD** (donos do serviço) | **Controlador**: decide quais dados coletar e para quê | Política de privacidade, consentimento dos atletas, autorização dos pais para menores (art. 14), direito de imagem, atender os pedidos dos titulares, canal de contato (encarregado) |
| **Equipe de desenvolvimento** | **Operador**, enquanto mantém o site e tem acesso ao banco | Tratar os dados só como a VMD mandar, manter a segurança (`docs/seguranca.md`), avisar a VMD em caso de incidente, devolver/apagar acessos ao fim do contrato |
| Cloudflare (site, fotos e vídeos), Neon (banco) | Suboperadores (hospedagem) | Termos de uso e de tratamento de dados de cada um. Os servidores podem ficar fora do Brasil |
| WhatsApp (Meta) | Ferramenta da VMD | A conversa e o que o atleta envia por lá |

O contrato com o atleta é feito pela VMD no WhatsApp, fora do site. O site não grava o formulário de cadastro.

## Dados que o site guarda

| Onde | O quê | Por quê |
|---|---|---|
| Banco (Neon) | Perfil público do atleta: nome, posição, clube, dados físicos e números; notícias; dados dos vídeos | Publicar o perfil, com autorização |
| Banco (Neon) | Admins: e-mail, nome, hash da senha, chave da verificação em duas etapas, sessões | Acesso ao painel |
| Banco (Neon) | Auditoria: ação, admin e **IP** de quem usou o painel | Segurança |
| R2 (Cloudflare) | Fotos e vídeos enviados pelo painel | Publicar o perfil e as notícias |
| Cookie | Idioma escolhido; sessão do painel (só ADM) | Funcionamento |

O site **não** guarda: data de nascimento, documentos, endereço, telefone, mensagens do cadastro.

## O que é da VMD (fora do site)

1. Termo de autorização de uso de imagem de cada atleta, assinado pelo responsável legal no caso de menores,
   **antes** de publicar perfil, foto ou vídeo.
2. Canal para os titulares pedirem acesso, correção ou exclusão (hoje: WhatsApp da VMD, na política).
3. Encarregado (DPO): empresas de pequeno porte podem ser dispensadas de nomear (Resolução CD/ANPD nº 2/2022),
   mas precisam manter o canal de contato. Confirmar com o advogado.
4. Contrato entre a VMD e a equipe de desenvolvimento com cláusula de tratamento de dados (papéis acima,
   incidentes, fim do contrato).

## Pedidos dos titulares (como atender pelo painel)

- **Retirar um perfil do ar**: no painel, desmarcar a publicação do atleta.
- **Apagar foto ou vídeo**: excluir no painel; o arquivo também é apagado do R2.
- **Apagar notícia**: excluir no painel (apaga também os vídeos dela).
- Registros de auditoria guardam IP de quem usou o painel (só a equipe), não de visitantes.

## Incidente (vazamento, acesso indevido)

1. Trocar as senhas (`npm run admin:criar`) e o `DATABASE_URL` (nova senha no Neon + `wrangler secret put`).
2. Ver a auditoria (início do painel / tabela `LogAuditoria`) para saber o que foi feito e de qual IP.
3. Avisar a VMD, que avalia a comunicação à ANPD e aos titulares (art. 48).
