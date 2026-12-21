"use server";

import { refresh } from "next/cache";
import { exigirPermissao } from "@/lib/acesso/atual";
import { salvarLimites } from "@/lib/cadastros/alertas";
import { ehTipo } from "@/lib/cadastros/definicoes";
import { salvarCadastro } from "@/lib/cadastros/servico";
import { armazenamento } from "@/lib/dados";
import { entradaDe } from "@/lib/formulario";
import { falha, type Resultado } from "@/lib/resultado";

export async function acaoSalvarCadastro(
  tipo: string,
  id: string | null,
  _: Resultado | null,
  dados: FormData,
): Promise<Resultado> {
  const autor = await exigirPermissao("cadastros.editar");
  if (!ehTipo(tipo)) return falha({}, "Este cadastro não existe.");
  const resultado = await salvarCadastro(armazenamento, autor, tipo, id, entradaDe(dados));
  if (resultado.ok) refresh();
  return resultado;
}

export async function acaoSalvarLimites(_: Resultado | null, dados: FormData): Promise<Resultado> {
  const autor = await exigirPermissao("cadastros.editar");
  const resultado = await salvarLimites(armazenamento, autor, entradaDe(dados));
  if (resultado.ok) refresh();
  return resultado;
}
