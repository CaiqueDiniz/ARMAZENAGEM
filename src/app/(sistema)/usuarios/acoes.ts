"use server";

import { refresh } from "next/cache";
import { exigirPermissao } from "@/lib/acesso/atual";
import { armazenamento } from "@/lib/dados";
import type { Resultado } from "@/lib/resultado";
import { redefinirSenha, salvarUsuario } from "@/lib/usuarios/servico";

const texto = (dados: FormData, campo: string) => String(dados.get(campo) ?? "");

export async function acaoSalvarUsuario(
  id: string | null,
  _: Resultado | null,
  dados: FormData,
): Promise<Resultado> {
  const autor = await exigirPermissao("usuarios.gerenciar");
  const resultado = await salvarUsuario(armazenamento, autor, id, {
    nome: texto(dados, "nome"),
    login: texto(dados, "login"),
    perfis: dados.getAll("perfis").map(String),
    senha: texto(dados, "senha"),
    ativo: dados.get("ativo") === "on",
  });
  if (resultado.ok) refresh();
  return resultado;
}

export async function acaoRedefinirSenha(id: string, _: Resultado | null, dados: FormData): Promise<Resultado> {
  const autor = await exigirPermissao("usuarios.gerenciar");
  const resultado = await redefinirSenha(armazenamento, autor, id, texto(dados, "senha"));
  if (resultado.ok) refresh();
  return resultado;
}
