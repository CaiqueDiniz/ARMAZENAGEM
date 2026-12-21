import { expect, test } from "vitest";
import { consultarIndicadores } from "@/lib/indicadores";
import { inserirCarga, novoArmazenamento } from "./apoio";

// Horários em UTC; a unidade está três horas atrás.
const marcos = (dia: string, hora: number, descarga = 30) => {
  const fim = Date.parse(`${dia}T${String(hora).padStart(2, "0")}:00:00.000Z`);
  const em = (min: number) => new Date(fim + min * 60000).toISOString();
  return {
    entrada: em(-200),
    inicioClassificacao: em(-190),
    fimClassificacao: em(-180),
    entradaPatio: em(-180),
    saidaPatio: em(-60),
    chegadaTombador: em(-50),
    inicioDescarga: em(-descarga),
    fimDescarga: em(0),
    saida: em(20),
  };
};

test("consolida por dia, turno e tombador, com tempo efetivo e limites", async () => {
  const { dados } = novoArmazenamento();
  const [t1, t2] = await dados.listar("tombadores");
  await inserirCarga(dados, { marcos: marcos("2026-03-02", 12, 50) }); // 09:00, turno A
  await inserirCarga(dados, { marcos: marcos("2026-03-02", 20, 30), tara: null }); // 17:00, turno B
  await inserirCarga(dados, { marcos: marcos("2026-03-03", 2, 10), tombadorId: t2.id }); // 23:00 do dia 2, turno C
  await inserirCarga(dados, { marcos: marcos("2026-03-03", 3, 10) }); // 00:00 do dia 3: fora
  const [motivo] = await dados.listar("motivosParada");
  await dados.transacao((tx) =>
    tx.inserir("paradas", {
      motivoId: motivo.id, motivoNome: motivo.nome, natureza: motivo.natureza,
      local: { tipo: "tombador", id: t1.id, nome: t1.nome }, cargaId: null, cargaPlaca: null,
      inicio: "2026-03-02T11:30:00.000Z", fim: "2026-03-02T11:50:00.000Z",
      observacao: null, abertaPor: "x", encerradaPor: "x",
    }),
  );

  const r = await consultarIndicadores(dados, { de: "2026-03-01", ate: "2026-03-02" });
  expect(r.total).toMatchObject({ descargas: 3, kg: 80000, semPeso: 1 });
  expect(r.total.medias).toMatchObject({ classificacao: 10, patio: 120, descarga: 30, interrupcao: 7, efetivo: 23 });
  // O limite da descarga é 40: só a de 50 passou. No pátio, 120 é o próprio limite.
  expect(r.total.acima.descarga).toEqual({ cargas: 1, de: 3 });
  expect(r.total.acima.patio).toEqual({ cargas: 0, de: 3 });
  expect(r.porParte.map((d) => [d.nome, d.descargas])).toEqual([["01/03/2026", 0], ["02/03/2026", 3]]);
  expect(r.porTurno.map((t) => [t.nome, t.descargas])).toEqual([["Turno A", 1], ["Turno B", 1], ["Turno C", 1]]);
  expect(r.porTombador.map((t) => [t.nome, t.descargas, t.medias.efetivo])).toEqual([
    ["Tombador 1", 2, 30],
    ["Tombador 2", 1, 10],
    ["Tombador 3", 0, null],
  ]);

  const doDois = await consultarIndicadores(dados, { de: "2026-03-01", ate: "2026-03-02", tombador: t2.id });
  expect(doDois.porTombador.map((t) => t.nome)).toEqual(["Tombador 2"]);
  expect(doDois.total.descargas).toBe(1);
});

test("período longo é dividido por mês e vira o ano sem pular", async () => {
  const { dados } = novoArmazenamento();
  await inserirCarga(dados, { marcos: marcos("2026-01-15", 12) });
  const r = await consultarIndicadores(dados, { de: "2025-11-20", ate: "2026-02-10" });
  expect(r.porMes).toBe(true);
  expect(r.porParte.map((p) => [p.nome, p.descargas])).toEqual([["11/2025", 0], ["12/2025", 0], ["01/2026", 1], ["02/2026", 0]]);
});

test("carga que ainda não saiu não entra na média de permanência", async () => {
  const { dados } = novoArmazenamento();
  const semSaida = { ...marcos("2026-03-02", 12), saida: undefined };
  await inserirCarga(dados, { marcos: semSaida, status: "descarregada" });
  await inserirCarga(dados, { marcos: marcos("2026-03-02", 13) });
  const r = await consultarIndicadores(dados, { de: "2026-03-02", ate: "2026-03-02" });
  expect(r.total.medias.permanencia).toBe(220);
  expect(r.total.acima.permanencia).toEqual({ cargas: 0, de: 1 });
});
