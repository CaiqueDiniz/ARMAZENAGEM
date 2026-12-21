import { expect, test } from "vitest";
import { consultar } from "@/lib/auditoria";
import { lerLimites, salvarLimites } from "@/lib/cadastros/alertas";
import { listarCadastro, salvarCadastro } from "@/lib/cadastros/servico";
import { turnoDoHorario } from "@/lib/datas";
import { escreverMinutos, lerNumero } from "@/lib/texto";
import { autor, novoArmazenamento } from "./apoio";

test("números no formato brasileiro", () => {
  expect(lerNumero("14,5")).toBe(14.5);
  expect(lerNumero("14.5")).toBe(14.5);
  expect(lerNumero("1.500")).toBe(1500);
  expect(lerNumero("1.234.567,89")).toBe(1234567.89);
  expect(lerNumero("abc")).toBeNull();
  expect(lerNumero("-3")).toBeNull();
  expect(escreverMinutos(45)).toBe("45 min");
  expect(escreverMinutos(150)).toBe("2 h 30 min");
});

test("cria, altera e inativa registrando o antes e o depois", async () => {
  const { dados } = novoArmazenamento();
  const criado = await salvarCadastro(dados, autor, "tombadores", null, {
    nome: "  Tombador   9 ",
    situacao: "operando",
  });
  expect(criado.ok).toBe(true);
  const novo = (await listarCadastro(dados, "tombadores")).find((t) => t.nome === "Tombador 9")!;
  expect(novo).toMatchObject({ situacao: "operando", observacao: null, ativo: true });

  await salvarCadastro(dados, autor, "tombadores", novo.id, { nome: "Tombador 9", situacao: "manutencao" });

  const { entradas } = await consultar(dados, {});
  expect(entradas.map((e) => e.acao)).toEqual(["inativou", "alterou", "criou"]);
  expect(entradas[1]).toMatchObject({
    usuarioNome: autor.nome,
    mudancas: [{ campo: "Situação", antes: "Operando", depois: "Em manutenção" }],
  });
});

test("salvar sem mudar nada não polui a auditoria", async () => {
  const { dados } = novoArmazenamento();
  const [soja] = (await listarCadastro(dados, "produtos")).filter((p) => p.nome === "Soja");
  await salvarCadastro(dados, autor, "produtos", soja.id, { nome: "Soja", codigo: "", ativo: "on" });
  expect((await consultar(dados, {})).total).toBe(0);
});

test("recusa nome repetido sem diferenciar acento e maiúscula", async () => {
  const { dados } = novoArmazenamento();
  const r = await salvarCadastro(dados, autor, "paradas", null, { nome: "FALTA DE CAMINHAO", natureza: "programada" });
  expect(r).toMatchObject({ ok: false, erros: { nome: expect.stringContaining("Já existe") } });
});

test("o mesmo item de classificação pode existir em produtos diferentes", async () => {
  const { dados } = novoArmazenamento();
  await salvarCadastro(dados, autor, "produtos", null, { nome: "Sorgo" });
  const produtos = await listarCadastro(dados, "produtos");
  const item = { nome: "Umidade", unidade: "%", limite: "13,5", ordem: "1" };
  const id = (nome: string) => produtos.find((p) => p.nome === nome)!.id;
  expect((await salvarCadastro(dados, autor, "classificacao", null, { ...item, produtoId: id("Sorgo") })).ok).toBe(true);
  expect((await salvarCadastro(dados, autor, "classificacao", null, { ...item, produtoId: id("Soja") })).ok).toBe(false);
});

test("valida cada tipo de campo", async () => {
  const { dados } = novoArmazenamento();
  expect(await salvarCadastro(dados, autor, "silos", null, { nome: "", local: "x", produtoId: "x", capacidade: "-1", situacao: "" }))
    .toMatchObject({ ok: false, erros: Object.fromEntries(["nome", "local", "produtoId", "capacidade", "situacao"].map((c) => [c, expect.any(String)])) });
  const turno = await salvarCadastro(dados, autor, "turnos", null, { nome: "D", inicio: "25:00", fim: "06:00" });
  expect(turno).toMatchObject({ ok: false, erros: { inicio: expect.any(String) } });
  const igual = await salvarCadastro(dados, autor, "turnos", null, { nome: "D", inicio: "06:00", fim: "06:00" });
  expect(igual).toMatchObject({ ok: false, erros: { fim: expect.any(String) } });
});

test("turno que vira a noite", async () => {
  const { dados } = novoArmazenamento();
  const turnos = await dados.listar("turnos");
  expect(turnoDoHorario(turnos, "06:00")?.nome).toBe("Turno A");
  expect(turnoDoHorario(turnos, "21:59")?.nome).toBe("Turno B");
  expect(turnoDoHorario(turnos, "23:30")?.nome).toBe("Turno C");
  expect(turnoDoHorario(turnos, "02:00")?.nome).toBe("Turno C");
});

test("limites de alerta aceitam só minutos inteiros e são auditados", async () => {
  const { dados } = novoArmazenamento();
  const base = { parada: "30", classificacao: "30", patio: "120", esperaTombador: "30", descarga: "40", permanencia: "360" };
  expect(await salvarLimites(dados, autor, { ...base, patio: "0" })).toMatchObject({ ok: false, erros: { patio: expect.any(String) } });
  expect((await salvarLimites(dados, autor, { ...base, patio: "90" })).ok).toBe(true);
  expect((await lerLimites(dados)).patio).toBe(90);
  expect((await consultar(dados, {})).entradas[0].mudancas).toEqual([
    { campo: "Espera no pátio", antes: "2 h", depois: "1 h 30 min" },
  ]);
});
