import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { NA_VERCEL } from "../ambiente";
import { cache } from "react";
import { armazenamento } from "../dados";
import type { Usuario } from "../dados/tipos";
import { pode, type Permissao } from "./permissoes";
import { DURACAO_PAINEL_MS, encerrarSessao, usuarioDaSessao } from "./sessoes";

const COOKIE = "sessao";

export const usuarioAtual = cache(
  async (): Promise<Usuario | null> => usuarioDaSessao(armazenamento, (await cookies()).get(COOKIE)?.value),
);

/** Exige login, mesmo com a senha provisória ainda por trocar. */
export async function exigirSessao(): Promise<Usuario> {
  return (await usuarioAtual()) ?? redirect("/login");
}

/**
 * Toda página e toda ação do sistema começa por aqui ou por exigirPermissao:
 * ações podem ser chamadas direto, sem passar pela tela.
 */
export async function exigirUsuario(): Promise<Usuario> {
  const usuario = await exigirSessao();
  if (usuario.deveTrocarSenha) redirect("/trocar-senha");
  return usuario;
}

export async function exigirPermissao(permissao: Permissao): Promise<Usuario> {
  const usuario = await exigirUsuario();
  if (!pode(usuario, permissao)) redirect("/sem-acesso");
  return usuario;
}

export async function guardarSessao(token: string) {
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: NA_VERCEL || process.env.COOKIE_SEGURO === "sim",
    path: "/",
    // O prazo que vale é o da sessão, conferido no servidor.
    maxAge: DURACAO_PAINEL_MS / 1000,
  });
}

export async function fecharSessao() {
  const loja = await cookies();
  const token = loja.get(COOKIE)?.value;
  if (token) await encerrarSessao(armazenamento, token);
  loja.delete(COOKIE);
}
