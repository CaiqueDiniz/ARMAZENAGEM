import type { Metadata } from "next";
import { exigirPermissao } from "@/lib/acesso/atual";
import { armazenamento } from "@/lib/dados";
import { escreverDataHora } from "@/lib/datas";
import { listarUsuarios } from "@/lib/usuarios/servico";
import { PainelUsuarios } from "./painel";

export const metadata: Metadata = { title: "Usuários" };

export default async function PaginaUsuarios() {
  const atual = await exigirPermissao("usuarios.gerenciar");
  const usuarios = await listarUsuarios(armazenamento);
  return (
    <PainelUsuarios
      idAtual={atual.id}
      usuarios={usuarios.map((u) => ({
        id: u.id,
        nome: u.nome,
        login: u.login,
        perfis: u.perfis,
        ativo: u.ativo,
        senhaProvisoria: u.deveTrocarSenha,
        ultimoAcesso: u.ultimoAcessoEm && escreverDataHora(u.ultimoAcessoEm),
      }))}
    />
  );
}
