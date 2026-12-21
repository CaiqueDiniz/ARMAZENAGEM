import { expect, test } from "vitest";
import { consultarRecebimentos } from "@/lib/cargas/rastreabilidade";
import type { Destino } from "@/lib/dados/tipos";
import { novoArmazenamento } from "./apoio";

test("soma por silo com divisão, sem peso e limites do período no horário da unidade", async () => {
  const { dados } = novoArmazenamento();
  const [soja, milho] = await dados.listar("produtos");
  const [s1, s2] = (await dados.listar("silos")).map((s) => ({ siloId: s.id, siloNome: s.nome }));
  let numero = 0;
  const inserir = (placa: string, fimDescarga: string, destinos: Destino[], tara: number | null, produto = soja) =>
    dados.transacao((tx) =>
      tx.inserir("cargas", {
        numero: ++numero, ticket: null, placa, transportadora: null, motorista: null,
        produtoId: produto.id, produtoNome: produto.nome, pesoBruto: 50000, tara, status: "descarregada", motivo: null,
        marcos: { entrada: "2026-01-01T00:00:00.000Z", fimDescarga }, classificacao: null, ordemPatio: null,
        tombadorId: "t", tombadorNome: "T", checklists: [], destinos, ocorrencias: [],
      }),
    );
  await inserir("AAA1A11", "2026-01-02T12:00:00.000Z", [{ ...s1, percentual: 60 }, { ...s2, percentual: 40 }], 10000);
  await inserir("BBB2B22", "2026-01-03T02:59:00.000Z", [{ ...s1, percentual: 100 }], null);
  // 00:00 do dia 3 na unidade: fora do período.
  await inserir("CCC3C33", "2026-01-03T03:00:00.000Z", [{ ...s1, percentual: 100 }], 10000, milho);

  const dia2 = { de: "2026-01-02", ate: "2026-01-02" };
  const r = await consultarRecebimentos(dados, dia2);
  expect(r).toMatchObject({ cargas: 2, kg: 40000, semPeso: 1 });
  expect(r.porSilo.map((s) => [s.nome, s.cargas, s.kg, s.semPeso])).toEqual([
    [s1.siloNome, 2, 24000, 1],
    [s2.siloNome, 1, 16000, 0],
  ]);
  expect((await consultarRecebimentos(dados, { ...dia2, silo: s2.siloId })).recebimentos).toMatchObject([{ kg: 16000 }]);
  const milhos = await consultarRecebimentos(dados, { de: "2026-01-01", ate: "2026-01-31", produto: milho.id, placa: "ccc" });
  expect(milhos.recebimentos.map((x) => x.carga.placa)).toEqual(["CCC3C33"]);
});
