import { readFileSync, writeFileSync } from "node:fs";
import { expect, test } from "vitest";
import { criarArmazenamentoEmArquivo } from "@/lib/dados/arquivo";
import { dadosIniciais } from "@/lib/dados/iniciais";
import { novoArmazenamento } from "./apoio";

const produto = (nome: string) => ({ nome, codigo: null, ativo: true });

test("o que foi gravado continua lá depois de reiniciar", async () => {
  const { caminho, dados } = novoArmazenamento();
  await dados.transacao((tx) => tx.inserir("produtos", produto("Sorgo")));
  const reaberto = criarArmazenamentoEmArquivo(caminho, dadosIniciais);
  expect((await reaberto.listar("produtos")).map((p) => p.nome)).toEqual(["Soja", "Milho", "Sorgo"]);
});

test("um erro no meio da transação não grava nada", async () => {
  const { dados } = novoArmazenamento();
  await expect(
    dados.transacao(async (tx) => {
      await tx.inserir("produtos", produto("Sorgo"));
      throw new Error("falhou");
    }),
  ).rejects.toThrow("falhou");
  expect(await dados.listar("produtos")).toHaveLength(2);
});

test("gravações simultâneas não se perdem", async () => {
  const { dados } = novoArmazenamento();
  await Promise.all(
    Array.from({ length: 25 }, (_, i) => dados.transacao((tx) => tx.inserir("produtos", produto(`P${i}`)))),
  );
  expect(await dados.listar("produtos")).toHaveLength(27);
});

test("a auditoria não pode ser alterada nem apagada", async () => {
  const { dados } = novoArmazenamento();
  const entrada = await dados.transacao((tx) =>
    tx.inserir("auditoria", {
      usuarioId: "1",
      usuarioNome: "A",
      acao: "criou",
      entidade: "Produtos",
      registroId: "x",
      registroNome: "X",
      mudancas: [],
    }),
  );
  await expect(dados.transacao((tx) => tx.remover("auditoria" as never, entrada.id))).rejects.toThrow("auditoria");
  await expect(dados.transacao((tx) => tx.atualizar("auditoria" as never, entrada.id, {}))).rejects.toThrow(
    "auditoria",
  );
});

test("arquivo danificado gera erro e não é sobrescrito", async () => {
  const { caminho, dados } = novoArmazenamento();
  writeFileSync(caminho, "{ quebrado");
  await expect(dados.transacao((tx) => tx.inserir("produtos", produto("Sorgo")))).rejects.toThrow("danificado");
  expect(readFileSync(caminho, "utf8")).toBe("{ quebrado");
});

test("quem consulta não consegue mudar o que está guardado", async () => {
  const { dados } = novoArmazenamento();
  const lista = await dados.listar("produtos");
  expect(() => Object.assign(lista[0], { nome: "Outro" })).toThrow(TypeError);
  lista.pop();
  await expect(
    dados.transacao(async (tx) => {
      const [soja] = await tx.listar("produtos");
      await tx.atualizar("produtos", soja.id, { nome: "Outro" });
      await tx.remover("produtos", soja.id);
      throw new Error("falhou");
    }),
  ).rejects.toThrow("falhou");
  expect((await dados.listar("produtos")).map((p) => p.nome)).toEqual(["Soja", "Milho"]);
});
