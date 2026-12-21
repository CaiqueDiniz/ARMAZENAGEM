import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { usuarioAtual } from "@/lib/acesso/atual";
import { armazenamento } from "@/lib/dados";
import { acaoEntrar } from "../acoes";
import { FormularioAcesso } from "../formulario-acesso";

export const metadata: Metadata = { title: "Entrar" };

type Props = { searchParams: Promise<{ restaurado?: string }> };

export default async function PaginaLogin({ searchParams }: Props) {
  if (await usuarioAtual()) redirect("/");
  if (!(await armazenamento.listar("usuarios")).length) redirect("/primeiro-acesso");
  return (
    <>
      <h1 className="text-3xl">Entrar no sistema</h1>
      {(await searchParams).restaurado && (
        <p className="mt-4 rounded-md bg-verde-fundo px-3 py-2.5 font-medium text-verde">
          Cópia restaurada. Entre com o usuário e a senha que valiam na data da cópia.
        </p>
      )}
      <p className="mt-2 mb-8 text-tinta-suave">Esqueceu a senha? Peça uma nova ao administrador da unidade.</p>
      <FormularioAcesso
        acao={acaoEntrar}
        botao="Entrar"
        campos={[
          { nome: "login", rotulo: "Usuário", completar: "username" },
          { nome: "senha", rotulo: "Senha", senha: true, completar: "current-password" },
        ]}
      />
    </>
  );
}
