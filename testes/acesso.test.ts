import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { beforeEach, expect, test } from "vitest";
import { pode } from "@/lib/acesso/permissoes";
import { encerrarSessao, entrar, usuarioDaSessao } from "@/lib/acesso/sessoes";
import {
  criarPrimeiroAdministrador,
  listarUsuarios,
  redefinirSenha,
  salvarUsuario,
  trocarSenha,
} from "@/lib/usuarios/servico";
import { novoArmazenamento } from "./apoio";

const aleatoria = () => randomBytes(12).toString("hex");
const senha = aleatoria();
let { caminho, dados } = novoArmazenamento();
let admin: { id: string; nome: string };
let token: string;

beforeEach(async () => {
  ({ caminho, dados } = novoArmazenamento());
  (globalThis as { __falhas?: Map<string, unknown> }).__falhas?.clear();
  const r = await criarPrimeiroAdministrador(dados, { nome: "Ana Souza", login: "Ana", senha, confirmacao: senha });
  if (!r.ok) throw new Error(r.mensagem);
  token = r.token;
  admin = (await usuarioDaSessao(dados, token))!;
});

const novoUsuario = (login: string, perfis = ["patio"]) =>
  salvarUsuario(dados, admin, null, { nome: `Pessoa ${login}`, login, perfis, senha, ativo: true });
const idDe = async (login: string) => (await listarUsuarios(dados)).find((u) => u.login === login)!.id;

test("o primeiro acesso só acontece uma vez", async () => {
  const r = await criarPrimeiroAdministrador(dados, { nome: "Invasor", login: "invasor", senha, confirmacao: senha });
  expect(r.ok).toBe(false);
  expect(await listarUsuarios(dados)).toHaveLength(1);
});

test("senha e token não ficam legíveis no arquivo nem na listagem", async () => {
  const texto = readFileSync(caminho, "utf8");
  expect(texto).not.toContain(senha);
  expect(texto).not.toContain(token);
  expect((await listarUsuarios(dados))[0]).not.toHaveProperty("senhaHash");
});

test("entra com a senha certa, sai e a sessão deixa de valer", async () => {
  expect((await entrar(dados, "ana", aleatoria())).ok).toBe(false);
  const r = await entrar(dados, " ANA ", senha);
  if (!r.ok) throw new Error(r.mensagem);
  expect((await usuarioDaSessao(dados, r.token))?.login).toBe("ana");
  await encerrarSessao(dados, r.token);
  expect(await usuarioDaSessao(dados, r.token)).toBeNull();
});

test("bloqueia depois de 5 erros, exista o usuário ou não", async () => {
  for (const login of ["ana", "ninguem"]) {
    for (let i = 0; i < 5; i++) await entrar(dados, login, aleatoria());
    expect(await entrar(dados, login, senha)).toMatchObject({ ok: false, mensagem: expect.stringContaining("Aguarde") });
  }
});

test("sessão vencida não vale", async () => {
  const [s] = await dados.listar("sessoes");
  await dados.transacao((tx) => tx.atualizar("sessoes", s.id, { expiraEm: new Date(Date.now() - 1).toISOString() }));
  expect(await usuarioDaSessao(dados, token)).toBeNull();
});

test("usuário novo precisa trocar a senha provisória", async () => {
  await novoUsuario("bruno");
  const r = await entrar(dados, "bruno", senha);
  if (!r.ok) throw new Error(r.mensagem);
  const bruno = (await usuarioDaSessao(dados, r.token))!;
  expect(bruno.deveTrocarSenha).toBe(true);

  const nova = aleatoria();
  expect((await trocarSenha(dados, bruno, { atual: senha, nova: senha, confirmacao: senha })).ok).toBe(false);
  expect((await trocarSenha(dados, bruno, { atual: senha, nova, confirmacao: nova })).ok).toBe(true);
  expect(await usuarioDaSessao(dados, r.token)).toBeNull();
  expect((await entrar(dados, "bruno", nova)).ok).toBe(true);
});

test("inativar ou redefinir a senha derruba quem está conectado", async () => {
  await novoUsuario("bruno");
  const id = await idDe("bruno");
  const antes = await entrar(dados, "bruno", senha);
  await redefinirSenha(dados, admin, id, aleatoria());
  expect(await usuarioDaSessao(dados, antes.ok ? antes.token : "")).toBeNull();

  await redefinirSenha(dados, admin, id, senha);
  const depois = await entrar(dados, "bruno", senha);
  await salvarUsuario(dados, admin, id, { nome: "Bruno", login: "bruno", perfis: ["patio"], senha: "", ativo: false });
  expect(await usuarioDaSessao(dados, depois.ok ? depois.token : "")).toBeNull();
  expect((await entrar(dados, "bruno", senha)).ok).toBe(false);
});

test("o sistema nunca fica sem administrador", async () => {
  const semAdmin = { nome: "Ana Souza", login: "ana", perfis: ["gestor"], senha: "", ativo: true };
  expect((await salvarUsuario(dados, admin, admin.id, semAdmin)).ok).toBe(false);
  await novoUsuario("carla", ["administrador"]);
  expect((await salvarUsuario(dados, admin, admin.id, semAdmin)).ok).toBe(true);
});

test("recusa login repetido e perfil desconhecido", async () => {
  expect((await novoUsuario("ana")).ok).toBe(false);
  expect((await novoUsuario("davi", ["chefe"])).ok).toBe(false);
});

test("permissões por perfil", () => {
  expect(pode({ perfis: ["administrador"] }, "usuarios.gerenciar")).toBe(true);
  expect(pode({ perfis: ["gestor"] }, "cadastros.editar")).toBe(true);
  expect(pode({ perfis: ["gestor"] }, "usuarios.gerenciar")).toBe(false);
  expect(pode({ perfis: ["patio", "portaria"] }, "cadastros.ver")).toBe(false);
});
