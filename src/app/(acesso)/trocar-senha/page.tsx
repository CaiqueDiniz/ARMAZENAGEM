import type { Metadata } from "next";
import Link from "next/link";
import { exigirSessao } from "@/lib/acesso/atual";
import { SENHA_MINIMA } from "@/lib/acesso/senha";
import { acaoSair, acaoTrocarSenha } from "../acoes";
import { FormularioAcesso } from "../formulario-acesso";

export const metadata: Metadata = { title: "Trocar senha" };

export default async function PaginaTrocarSenha() {
  const usuario = await exigirSessao();
  return (
    <>
      <h1 className="text-3xl">Trocar senha</h1>
      <p className="mt-2 mb-8 text-tinta-suave">
        {usuario.deveTrocarSenha
          ? "Sua senha é provisória. Escolha uma senha só sua para continuar."
          : "Ao trocar, os outros aparelhos conectados com seu usuário são desconectados."}
      </p>
      <FormularioAcesso
        acao={acaoTrocarSenha}
        botao="Trocar senha"
        campos={[
          { nome: "atual", rotulo: "Senha atual", senha: true, completar: "current-password" },
          {
            nome: "nova",
            rotulo: "Nova senha",
            senha: true,
            completar: "new-password",
            ajuda: `Pelo menos ${SENHA_MINIMA} caracteres.`,
          },
          { nome: "confirmacao", rotulo: "Repita a nova senha", senha: true, completar: "new-password" },
        ]}
      />
      <div className="mt-4">
        {usuario.deveTrocarSenha ? (
          <form action={acaoSair}>
            <button className="botao botao-secundario w-full">Sair</button>
          </form>
        ) : (
          <Link href="/" className="botao botao-secundario w-full">
            Cancelar
          </Link>
        )}
      </div>
    </>
  );
}
