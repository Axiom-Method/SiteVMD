import Link from "next/link";
import { listarPerfis } from "@/constants/atletas-perfil";
import { obterAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { LIMITE_MIDIA_BYTES, usoMidia } from "@/lib/storage";

const ACOES: Record<string, string> = {
  login: "Entrou no painel",
  "login.falhou": "Tentativa de login falhou",
  "login.bloqueado": "Conta bloqueada por tentativas",
  "atleta.numeros": "Alterou números do atleta",
  "campo.criado": "Criou um número",
  "campo.alterado": "Alterou um número",
  "campo.excluido": "Removeu um número",
  "admin.senha_definida": "Senha de admin definida",
  "admin.2fa_ativado": "Ativou a verificação em duas etapas",
  "admin.2fa_desativado": "Desativou a verificação em duas etapas",
  "noticia.criada": "Criou uma notícia",
  "noticia.alterada": "Alterou uma notícia",
  "noticia.excluida": "Excluiu uma notícia",
  "video.link": "Adicionou um vídeo (link)",
  "video.enviado": "Enviou um vídeo (arquivo)",
  "video.excluido": "Excluiu um vídeo",
};

const gb = (bytes: number) => `${(bytes / 1024 ** 3).toLocaleString("pt-BR", { maximumFractionDigits: 2 })} GB`;
const dataHora = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" });

export default async function PainelInicio() {
  const admin = await obterAdmin();
  const [campos, noticias, uso, logs, conta] = await Promise.all([
    db.campoEstatistica.count(),
    db.noticia.count(),
    usoMidia(),
    db.logAuditoria.findMany({ orderBy: { criadoEm: "desc" }, take: 8, include: { admin: { select: { nome: true } } } }),
    db.admin.findUnique({ where: { id: admin!.id }, select: { totpSegredo: true } }),
  ]);

  return (
    <>
      <h1 className="admin__titulo">Olá, {admin?.nome}</h1>
      {!conta?.totpSegredo && (
        <p className="admin-aviso admin-aviso--erro">
          Sua conta entra só com a senha. <Link href="/admin/conta">Ative a verificação em duas etapas</Link> (código do celular)
          para proteger o painel.
        </p>
      )}
      <div className="admin-cards">
        <Link href="/admin/atletas" className="admin-card">
          <strong>{(await listarPerfis({ incluirOcultos: true })).length}</strong>
          <span>Atletas</span>
          <small>Editar os números de cada atleta</small>
        </Link>
        <Link href="/admin/numeros" className="admin-card">
          <strong>{campos}</strong>
          <span>Números cadastrados</span>
          <small>Escolher o que cada esporte e posição mostra</small>
        </Link>
        <Link href="/admin/noticias" className="admin-card">
          <strong>{noticias}</strong>
          <span>Notícias</span>
          <small>Escrever notícias e colocar vídeos</small>
        </Link>
      </div>

      {/* Só o painel vê: espaço do plano grátis do Cloudflare R2 (fotos e vídeos enviados como arquivo) */}
      <h2 className="admin__subtitulo">Armazenamento de fotos e vídeos</h2>
      <p className="admin__texto">
        {gb(uso.bytes)} de {gb(LIMITE_MIDIA_BYTES)} usados no plano grátis ({Math.round(uso.fracao * 100)}%).
      </p>
      <meter className="admin-uso" min={0} max={1} low={0.8} high={0.95} optimum={0} value={Math.min(uso.fracao, 1)}>
        {Math.round(uso.fracao * 100)}%
      </meter>
      {uso.nivel === "alerta" && (
        <p className="admin-aviso admin-form__largo" role="status">
          O armazenamento passou de 80%. Prefira links do YouTube e exclua vídeos que não são mais usados.
        </p>
      )}
      {uso.nivel === "critico" && (
        <p className="admin-aviso admin-aviso--erro admin-form__largo" role="alert">
          O armazenamento passou de 95%: o envio de vídeos em arquivo está pausado para não gerar cobrança. Exclua vídeos ou use links do
          YouTube.
        </p>
      )}

      <h2 className="admin__subtitulo">Atividade recente</h2>
      {logs.length === 0 ? (
        <p className="vazio">Nada por aqui ainda.</p>
      ) : (
        <table className="admin-tabela">
          <thead>
            <tr>
              <th scope="col">Quando</th>
              <th scope="col">Quem</th>
              <th scope="col">O quê</th>
              <th scope="col">Onde</th>
            </tr>
          </thead>
          <tbody>
            {logs.map((l) => (
              <tr key={l.id}>
                <td>{dataHora.format(l.criadoEm)}</td>
                <td>{l.admin?.nome ?? "—"}</td>
                <td>{ACOES[l.acao] ?? l.acao}</td>
                <td>{l.alvo}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
