"use server";

import { redirect } from "next/navigation";
import { exigirSessao, fecharSessao, guardarSessao } from "@/lib/acesso/atual";
import { entrar } from "@/lib/acesso/sessoes";
import { armazenamento } from "@/lib/dados";
import { falha, type Resultado } from "@/lib/resultado";
import { criarPrimeiroAdministrador, trocarSenha } from "@/lib/usuarios/servico";

const texto = (dados: FormData, campo: string) => String(dados.get(campo) ?? "");

export async function acaoEntrar(_: Resultado | null, dados: FormData): Promise<Resultado> {
  const r = await entrar(armazenamento, texto(dados, "login"), texto(dados, "senha"));
  if (!r.ok) return falha({}, r.mensagem);
  await guardarSessao(r.token);
  redirect("/");
}

export async function acaoPrimeiroAcesso(_: Resultado | null, dados: FormData): Promise<Resultado> {
  const r = await criarPrimeiroAdministrador(armazenamento, {
    nome: texto(dados, "nome"),
    login: texto(dados, "login"),
    senha: texto(dados, "senha"),
    confirmacao: texto(dados, "confirmacao"),
  });
  if (!r.ok) return r;
  await guardarSessao(r.token);
  redirect("/");
}

export async function acaoTrocarSenha(_: Resultado | null, dados: FormData): Promise<Resultado> {
  const usuario = await exigirSessao();
  const r = await trocarSenha(armazenamento, usuario, {
    atual: texto(dados, "atual"),
    nova: texto(dados, "nova"),
    confirmacao: texto(dados, "confirmacao"),
  });
  if (!r.ok) return r;
  await guardarSessao(r.token);
  redirect("/");
}

export async function acaoSair() {
  await fecharSessao();
  redirect("/login");
}
