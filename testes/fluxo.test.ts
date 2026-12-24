import { expect, test } from "vitest";
import { LISTA_STATUS } from "@/lib/cargas/etapas";
import { ligacoesUsadas, montarFluxo, movimentacoes, posicoesNoFluxo } from "@/lib/cargas/fluxo";
import type { StatusCarga } from "@/lib/dados/tipos";

const cargas = (...status: StatusCarga[]) => status.map((s, i) => ({ id: `c${i}`, status: s }));

test("cada carga na unidade conta em uma etapa só", () => {
  const naUnidade = LISTA_STATUS.filter((s) => s !== "finalizada" && s !== "cancelada");
  const fluxo = montarFluxo(cargas(...naUnidade), () => true);
  expect(fluxo.map((e) => [e.rotulo, e.total])).toEqual([
    ["Portaria", null],
    ["Classificação", 3],
    ["Pátio", 2],
    ["Tombadores", 3],
    ["Saída", 2],
  ]);
  expect(fluxo.map((e) => e.nota)).toEqual([null, "1 retida", null, null, "1 recusada"]);
  expect(Object.keys(posicoesNoFluxo(cargas(...naUnidade)))).toHaveLength(naUnidade.length);
});

test("vazio mostra zero, e só há caminho para quem tem permissão", () => {
  const fluxo = montarFluxo([], (p) => p === "patio.operar");
  expect(fluxo.map((e) => e.total)).toEqual([null, 0, 0, 0, 0]);
  expect(fluxo.map((e) => e.href)).toEqual([null, null, "/patio", null, null]);
  expect(fluxo.every((e) => e.nota === null)).toBe(true);
});

test("só acende a ligação por onde uma carga passou", () => {
  const ligacoes = (antes: object, depois: object) => ligacoesUsadas(movimentacoes({ ...antes }, { ...depois }));
  expect(ligacoes({ a: 1, b: 2 }, { a: 1, b: 2 })).toEqual({});
  expect(ligacoes({}, { a: 1 })).toEqual({ 0: "ida" });
  expect(ligacoes({ a: 2, b: 3 }, { a: 3, b: 4 })).toEqual({ 2: "ida", 3: "ida" });
  // Devolvida ao pátio.
  expect(ligacoes({ a: 3 }, { a: 2 })).toEqual({ 2: "volta" });
  // Recusada: vai direto para a saída.
  expect(ligacoes({ a: 1 }, { a: 4 })).toEqual({});
  // Saiu da unidade ou foi cancelada.
  expect(ligacoes({ a: 4 }, {})).toEqual({});
});
