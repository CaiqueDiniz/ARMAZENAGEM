import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { usuarioAtual } from "@/lib/acesso/atual";
import { armazenamento } from "@/lib/dados";
import { FormularioLogin } from "./formulario-login";

export const metadata: Metadata = { title: "Entrar" };

type Props = { searchParams: Promise<{ restaurado?: string }> };

export default async function PaginaLogin({ searchParams }: Props) {
  if (await usuarioAtual()) redirect("/");
  if (!(await armazenamento.listar("usuarios")).length) redirect("/primeiro-acesso");
  return (
    <>
      <div className="acesso-surge">
        <span className="acesso-icone">
          <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">
            <path d="M2.5 20.5h19M4 20.5V8.7a3.5 1.6 0 0 1 7 0v11.8M4 8.7 6.8 4h1.4L11 8.7M13.5 20.5v-8.3a3 1.4 0 0 1 6 0v8.3M13.5 12.2 15.9 8h1.2l2.4 4.2M4 12.6h7M4 16.5h7M13.5 16.3h6" />
          </svg>
        </span>
        <h1 className="acesso-boas-vindas">Bem-vindo!</h1>
      </div>
      {(await searchParams).restaurado && (
        <p className="mt-5 rounded-lg bg-verde-fundo px-4 py-3 font-medium text-verde">
          Cópia restaurada. Entre com o usuário e a senha que valiam na data da cópia.
        </p>
      )}
      <FormularioLogin />
    </>
  );
}
