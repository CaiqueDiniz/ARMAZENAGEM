import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { exigirPermissao } from "@/lib/acesso/atual";
import { pode } from "@/lib/acesso/permissoes";
import { definicaoDe, ehTipo } from "@/lib/cadastros/definicoes";
import { listarCadastro } from "@/lib/cadastros/servico";
import { armazenamento } from "@/lib/dados";
import { PainelCadastro } from "./painel";

type Props = { params: Promise<{ tipo: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { tipo } = await params;
  return { title: ehTipo(tipo) ? definicaoDe(tipo).titulo : "Cadastros" };
}

export default async function PaginaCadastro({ params }: Props) {
  const usuario = await exigirPermissao("cadastros.ver");
  const { tipo } = await params;
  if (!ehTipo(tipo)) notFound();

  const [registros, produtos] = await Promise.all([
    listarCadastro(armazenamento, tipo),
    listarCadastro(armazenamento, "produtos"),
  ]);
  return (
    <PainelCadastro
      key={tipo}
      tipo={tipo}
      registros={registros}
      produtos={produtos.map(({ id, nome, ativo }) => ({ id, nome, ativo }))}
      podeEditar={pode(usuario, "cadastros.editar")}
    />
  );
}
