import type { Metadata } from "next";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { SENHA_MINIMA } from "@/lib/acesso/senha";
import { armazenamento } from "@/lib/dados";
import { acaoPrimeiroAcesso } from "../acoes";
import { FormularioAcesso } from "../formulario-acesso";

export const metadata: Metadata = { title: "Primeiro acesso" };

export default async function PaginaPrimeiroAcesso() {
  await connection();
  if ((await armazenamento.listar("usuarios")).length) redirect("/login");
  return (
    <>
      <h1 className="text-3xl">Primeiro acesso</h1>
      <p className="mt-2 mb-8 text-tinta-suave">
        Crie o usuário administrador. Depois, é ele quem cadastra as outras pessoas.
      </p>
      <FormularioAcesso
        acao={acaoPrimeiroAcesso}
        botao="Criar administrador"
        campos={[
          { nome: "nome", rotulo: "Nome completo", completar: "name" },
          { nome: "login", rotulo: "Usuário", completar: "username", ajuda: "Sem espaços, como ana.souza." },
          {
            nome: "senha",
            rotulo: "Senha",
            senha: true,
            completar: "new-password",
            ajuda: `Pelo menos ${SENHA_MINIMA} caracteres.`,
          },
          { nome: "confirmacao", rotulo: "Repita a senha", senha: true, completar: "new-password" },
        ]}
      />
    </>
  );
}
