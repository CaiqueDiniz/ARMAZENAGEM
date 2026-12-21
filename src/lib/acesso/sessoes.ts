import { createHash, randomBytes } from "node:crypto";
import type { Armazenamento, Leitura, Transacao, Usuario } from "../dados/tipos";
import { simplificar } from "../texto";
import { ehSoPainel } from "./permissoes";
import { conferirSenha } from "./senha";

const HORA_MS = 60 * 60 * 1000;
/** Uma sessão cobre um turno com folga. */
const DURACAO_MS = 12 * HORA_MS;
/** Quem só vê o painel fica conectado por mais tempo: a TV não tem quem digite a senha todo dia. */
export const DURACAO_PAINEL_MS = 90 * 24 * HORA_MS;

const MAXIMO_FALHAS = 5;
const BLOQUEIO_MS = 5 * 60 * 1000;

const hashDe = (token: string) => createHash("sha256").update(token).digest("hex");

export async function abrirSessao(tx: Transacao, usuarioId: string): Promise<string> {
  const agora = Date.now();
  for (const s of await tx.listar("sessoes")) {
    if (Date.parse(s.expiraEm) <= agora) await tx.remover("sessoes", s.id);
  }
  const usuario = await tx.buscar("usuarios", usuarioId);
  const soPainel = usuario !== null && ehSoPainel(usuario.perfis);
  const token = randomBytes(32).toString("base64url");
  await tx.inserir("sessoes", {
    id: hashDe(token),
    usuarioId,
    expiraEm: new Date(agora + (soPainel ? DURACAO_PAINEL_MS : DURACAO_MS)).toISOString(),
  });
  await tx.atualizar("usuarios", usuarioId, { ultimoAcessoEm: new Date(agora).toISOString() });
  return token;
}

export async function usuarioDaSessao(dados: Leitura, token: string | undefined): Promise<Usuario | null> {
  if (!token) return null;
  const sessao = await dados.buscar("sessoes", hashDe(token));
  if (!sessao || Date.parse(sessao.expiraEm) <= Date.now()) return null;
  const usuario = await dados.buscar("usuarios", sessao.usuarioId);
  return usuario?.ativo ? usuario : null;
}

export async function encerrarSessao(armazenamento: Armazenamento, token: string) {
  const id = hashDe(token);
  await armazenamento.transacao(async (tx) => {
    if (await tx.buscar("sessoes", id)) await tx.remover("sessoes", id);
  });
}

export async function encerrarSessoesDe(tx: Transacao, usuarioId: string) {
  for (const s of await tx.listar("sessoes")) {
    if (s.usuarioId === usuarioId) await tx.remover("sessoes", s.id);
  }
}

// Tentativas erradas por login, existente ou não. Fica em memória: reiniciar o sistema zera a contagem.
const global = globalThis as typeof globalThis & { __falhas?: Map<string, { vezes: number; ate: number }> };
const falhas = (global.__falhas ??= new Map<string, { vezes: number; ate: number }>());

export type Entrou = { ok: true; token: string } | { ok: false; mensagem: string };

export async function entrar(armazenamento: Armazenamento, login: string, senha: string): Promise<Entrou> {
  const chave = simplificar(login).slice(0, 60);
  const agora = Date.now();
  for (const [k, f] of falhas) if (f.ate <= agora) falhas.delete(k);

  const anteriores = falhas.get(chave);
  if (anteriores && anteriores.vezes >= MAXIMO_FALHAS) {
    return { ok: false, mensagem: "Muitas tentativas erradas. Aguarde 5 minutos e tente de novo." };
  }
  // Conta antes de conferir, para que tentativas simultâneas também entrem no limite.
  falhas.set(chave, { vezes: (anteriores?.vezes ?? 0) + 1, ate: agora + BLOQUEIO_MS });

  const usuario = (await armazenamento.listar("usuarios")).find((u) => u.login === chave);
  const confere = await conferirSenha(senha, usuario?.senhaHash ?? null);
  if (!usuario || !usuario.ativo || !confere) return { ok: false, mensagem: "Usuário ou senha incorretos." };

  falhas.delete(chave);
  return { ok: true, token: await armazenamento.transacao((tx) => abrirSessao(tx, usuario.id)) };
}
