"use client";

import { useActionState } from "react";
import { entrar, type EstadoLogin } from "./acoes";

export function FormLogin({ proximo }: { proximo?: string }) {
  const [estado, acao, enviando] = useActionState<EstadoLogin, FormData>(entrar, {});

  return (
    <form action={acao} className="admin-login__form" noValidate>
      {estado.erro && (
        <p className="admin-aviso admin-aviso--erro" role="alert">
          {estado.erro}
        </p>
      )}
      <input type="hidden" name="proximo" value={proximo ?? ""} />
      <div className="campo">
        <label htmlFor="email">E-mail</label>
        <input id="email" name="email" type="email" autoComplete="username" required defaultValue={estado.email} />
      </div>
      <div className="campo">
        <label htmlFor="senha">Senha</label>
        <input id="senha" name="senha" type="password" autoComplete="current-password" required />
      </div>
      <div className="campo">
        <label htmlFor="codigo">Código do app autenticador</label>
        <input id="codigo" name="codigo" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]{6,7}" maxLength={7} aria-describedby="codigo-ajuda" />
        <p id="codigo-ajuda" className="campo__dica">6 números. Deixe em branco se ainda não ativou a verificação em duas etapas.</p>
      </div>
      <button type="submit" className="btn btn--primario" disabled={enviando}>
        {enviando ? "Entrando..." : "Entrar"}
      </button>
    </form>
  );
}
