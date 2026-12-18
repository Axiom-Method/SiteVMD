import type { Metadata } from "next";
import { exigirAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { linkAutenticador } from "@/lib/totp";
import { Aviso } from "../Aviso";
import { cancelarDoisFatores, comecarDoisFatores, confirmarDoisFatores, trocarCelular } from "./acoes";

export const metadata: Metadata = { title: "Minha conta" };

const CampoCodigo = () => (
  <div className="campo">
    <label htmlFor="codigo">Código de 6 números do app</label>
    <input id="codigo" name="codigo" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]{6,7}" maxLength={7} required />
  </div>
);

type Props = { searchParams: Promise<{ ok?: string; erro?: string }> };

export default async function MinhaConta({ searchParams }: Props) {
  const busca = await searchParams;
  const admin = await exigirAdmin({ semDoisFatores: true });
  const conta = await db.admin.findUniqueOrThrow({
    where: { id: admin.id },
    select: { email: true, totpSegredo: true, totpPendente: true },
  });

  return (
    <>
      <h1 className="admin__titulo">Minha conta</h1>
      <Aviso ok={busca.ok} erro={busca.erro} />

      <h2 className="admin__subtitulo">Verificação em duas etapas</h2>
      {conta.totpSegredo ? (
        <>
          <p className="admin-aviso admin-aviso--ok">
            <strong>Ativada.</strong> Para entrar no painel são pedidos a senha e o código do app autenticador do seu celular.
          </p>
          <p className="admin__texto">
            <strong>Vai trocar de celular?</strong> Digite um código do celular atual e clique em &quot;Trocar de celular&quot;:
            a chave antiga deixa de valer e aparece uma nova para configurar no celular novo.
          </p>
          <p className="admin__texto">
            Perdeu o celular? Quem tem acesso ao servidor roda <code>npm run admin:criar</code> com o seu e-mail: isso define
            uma senha nova e desliga a verificação, para você ativar de novo.
          </p>
          <form action={trocarCelular} className="admin-form">
            <CampoCodigo />
            <button type="submit" className="btn btn--contorno">
              Trocar de celular
            </button>
          </form>
        </>
      ) : conta.totpPendente ? (
        <>
          <ol className="admin__texto">
            <li>
              No celular, instale um app autenticador: <strong>Google Authenticator</strong>, <strong>Microsoft Authenticator</strong>{" "}
              ou outro de sua preferência.
            </li>
            <li>
              Abrindo esta página no celular, toque em <a href={linkAutenticador(conta.totpPendente, conta.email)}>adicionar no app</a>.
              No computador, escolha no app &quot;Inserir chave de configuração&quot; e digite a chave abaixo (tipo: baseado em tempo).
            </li>
            <li>Digite o código de 6 números que o app mostrar.</li>
          </ol>
          <p className="admin-chave" aria-label="Chave de configuração">
            {conta.totpPendente.match(/.{1,4}/g)?.join(" ")}
          </p>
          <p className="admin__texto">Não compartilhe esta chave: quem tiver ela consegue gerar os seus códigos.</p>
          <form action={confirmarDoisFatores} className="admin-form">
            <CampoCodigo />
            <button type="submit" className="btn btn--primario">
              Confirmar e ativar
            </button>
          </form>
          <form action={cancelarDoisFatores}>
            <button type="submit" className="btn btn--contorno btn--sm">
              Cancelar
            </button>
          </form>
        </>
      ) : (
        <>
          <p className="admin-aviso admin-aviso--erro">
            <strong>Obrigatória.</strong> Para usar o painel, ative a verificação em duas etapas: além da senha, o login pede
            um código do seu celular. Assim, quem descobrir a senha não entra.
          </p>
          <form action={comecarDoisFatores}>
            <button type="submit" className="btn btn--primario">
              Ativar
            </button>
          </form>
        </>
      )}
    </>
  );
}
