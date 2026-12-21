import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { expect, test, vi } from "vitest";
import { baixarCopia, fazerCopia, restaurarCopia } from "@/lib/copias";
import { criarArmazenamentoEmArquivo } from "@/lib/dados/arquivo";
import { dadosIniciais } from "@/lib/dados/iniciais";
import { criarPrimeiroAdministrador } from "@/lib/usuarios/servico";
import { autor, inserirCarga, novoArmazenamento } from "./apoio";

const senha = "senha-de-teste-123";
async function comAdministrador() {
  const a = novoArmazenamento();
  await criarPrimeiroAdministrador(a.dados, { nome: "Ana Teste", login: "ana", senha, confirmacao: senha });
  return { ...a, copias: a.dados.copias };
}
const chegada = { marcos: { entrada: "2026-03-02T12:00:00.000Z" } };

test("a cópia automática sai na primeira gravação e depois a cada 6 horas, mesmo reiniciando", async () => {
  const { caminho, dados, copias } = await comAdministrador();
  await inserirCarga(dados, chegada);
  expect((await copias.listar()).map((c) => c.origem)).toEqual(["automatica"]);

  const reaberto = criarArmazenamentoEmArquivo(caminho, dadosIniciais);
  await inserirCarga(reaberto, chegada);
  expect(await reaberto.copias.listar()).toHaveLength(1);

  vi.useFakeTimers({ toFake: ["Date"], now: Date.now() + 7 * 3600000 });
  try {
    await inserirCarga(reaberto, chegada);
    expect(await reaberto.copias.listar()).toHaveLength(2);
  } finally {
    vi.useRealTimers();
  }
});

test("guarda só as 60 automáticas mais novas e nunca apaga as manuais", async () => {
  const { caminho, dados, copias } = await comAdministrador();
  await copias.listar();
  const pasta = join(dirname(caminho), "copias");
  for (let i = 0; i < 70; i++) {
    writeFileSync(join(pasta, `2025-01-01T00-00-${String(i % 60).padStart(2, "0")}-${String(i).padStart(3, "0")}Z-automatica.json`), "{}");
  }
  writeFileSync(join(pasta, "2024-01-01T00-00-00-000Z-manual.json"), "{}");
  vi.useFakeTimers({ toFake: ["Date"], now: Date.now() + 7 * 3600000 });
  try {
    await inserirCarga(dados, chegada);
    const lista = await copias.listar();
    expect(lista.filter((c) => c.origem === "automatica")).toHaveLength(60);
    expect(lista.at(-1)?.nome).toBe("2024-01-01T00-00-00-000Z-manual.json");
  } finally {
    vi.useRealTimers();
  }
});

test("restaurar volta os dados, guarda os atuais, derruba as sessões e fica na auditoria", async () => {
  const { caminho, dados, copias } = await comAdministrador();
  await inserirCarga(dados, { ...chegada, placa: "AAA1A11" });
  expect((await fazerCopia(dados, copias, autor)).ok).toBe(true);
  const manual = (await copias.listar()).find((c) => c.origem === "manual")!;
  expect(JSON.parse((await copias.ler(manual.nome))!).dados.sessoes).toEqual([]);
  await inserirCarga(dados, { ...chegada, placa: "BBB2B22" });

  expect(await restaurarCopia(copias, autor, manual.nome, "sim")).toMatchObject({ ok: false, erros: { confirmacao: expect.any(String) } });
  expect(await dados.listar("cargas")).toHaveLength(2);

  expect(await restaurarCopia(copias, autor, manual.nome, "Restaurar")).toMatchObject({ ok: true });
  expect((await dados.listar("cargas")).map((c) => c.placa)).toEqual(["AAA1A11"]);
  expect(await dados.listar("sessoes")).toEqual([]);
  expect((await dados.listar("auditoria")).at(-1)).toMatchObject({ acao: "restaurou", usuarioNome: autor.nome });
  // O que valia antes continua disponível, e o arquivo em disco é o restaurado.
  const antes = (await copias.listar()).find((c) => c.origem === "antes-de-restaurar")!;
  expect(JSON.parse((await copias.ler(antes.nome))!).dados.cargas).toHaveLength(2);
  expect(JSON.parse(readFileSync(caminho, "utf8")).dados.cargas).toHaveLength(1);
});

test("cópia danificada, incompleta ou sem administrador não é restaurada", async () => {
  const { caminho, dados, copias } = await comAdministrador();
  await inserirCarga(dados, chegada);
  await copias.listar();
  const pasta = join(dirname(caminho), "copias");
  const casos = ["{ quebrado", '{"versao":1,"dados":{"usuarios":[]}}', JSON.stringify({ versao: 1, dados: dadosIniciais() })];
  for (const [i, texto] of casos.entries()) {
    const nome = `2025-01-01T00-00-00-00${i}Z-manual.json`;
    writeFileSync(join(pasta, nome), texto);
    expect((await restaurarCopia(copias, autor, nome, "restaurar")).ok, texto.slice(0, 30)).toBe(false);
  }
  expect(await dados.listar("cargas")).toHaveLength(1);
  expect(readdirSync(pasta).some((n) => n.includes("antes-de-restaurar"))).toBe(false);
});

test("só lê arquivos de cópia, nunca outro caminho", async () => {
  const { dados, copias } = await comAdministrador();
  for (const nome of ["../sistema.json", "..\\sistema.json", "C:/Windows/win.ini", "2025-01-01T00-00-00-000Z-manual.json/../../sistema.json"]) {
    expect(await copias.ler(nome)).toBeNull();
    expect(await baixarCopia(dados, copias, autor, nome)).toBeNull();
  }
});

test("pasta de cópias com defeito não impede a operação e aparece como falha", async () => {
  const { caminho } = novoArmazenamento();
  const ocupado = join(dirname(caminho), "arquivo-no-lugar-da-pasta");
  writeFileSync(ocupado, "x");
  const silencio = vi.spyOn(console, "error").mockImplementation(() => {});
  const dados = criarArmazenamentoEmArquivo(caminho, dadosIniciais, ocupado);
  await inserirCarga(dados, chegada);
  expect(await dados.listar("cargas")).toHaveLength(1);
  expect((await fazerCopia(dados, dados.copias, autor)).ok).toBe(false);
  expect(dados.copias.falha()).toBeTruthy();
  silencio.mockRestore();
});
