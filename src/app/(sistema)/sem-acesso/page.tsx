import type { Metadata } from "next";
import Link from "next/link";
import { Cabecalho } from "@/componentes/cabecalho";
import { exigirUsuario } from "@/lib/acesso/atual";

export const metadata: Metadata = { title: "Sem acesso" };

export default async function PaginaSemAcesso() {
  await exigirUsuario();
  return (
    <>
      <Cabecalho
        titulo="Seu perfil não acessa esta tela"
        descricao="Se você precisa dela no seu trabalho, peça ao administrador da unidade para incluir o perfil adequado."
      />
      <Link href="/" className="botao botao-principal">
        Voltar ao início
      </Link>
    </>
  );
}
