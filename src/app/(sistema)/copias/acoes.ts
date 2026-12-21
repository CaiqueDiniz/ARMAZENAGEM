"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { exigirPermissao } from "@/lib/acesso/atual";
import { fazerCopia, restaurarCopia } from "@/lib/copias";
import { armazenamento, copias } from "@/lib/dados";
import type { Resultado } from "@/lib/resultado";

export async function acaoFazerCopia(): Promise<Resultado> {
  const autor = await exigirPermissao("copias.gerenciar");
  const resultado = await fazerCopia(armazenamento, copias, autor);
  refresh();
  return resultado;
}

export async function acaoRestaurarCopia(nome: string, _: Resultado | null, dados: FormData): Promise<Resultado> {
  const autor = await exigirPermissao("copias.gerenciar");
  const resultado = await restaurarCopia(copias, autor, nome, String(dados.get("confirmacao") ?? ""));
  // A sessão de quem restaurou também deixou de valer.
  if (resultado.ok) redirect("/login?restaurado=sim");
  return resultado;
}
