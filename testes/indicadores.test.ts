import { expect, test } from "vitest";
import { consultarIndicadores } from "@/lib/indicadores";
import { consultarParadas } from "@/lib/paradas/consulta";
import { montarRelatorio } from "@/lib/relatorios/montar";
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

test("turno que vira a noite conta inteiro no dia em que começou", async () => {
  const { dados } = novoArmazenamento();
  const turnoC = (await dados.listar("turnos")).find((t) => t.nome === "Turno C")!;
  const [t1] = await dados.listar("tombadores");
  await inserirCarga(dados, { marcos: marcos("2026-03-02", 5) }); // 02:00 do dia 2: turno que começou no dia 1
  await inserirCarga(dados, { marcos: marcos("2026-03-02", 12) }); // 09:00, turno A
  await inserirCarga(dados, { marcos: marcos("2026-03-03", 2) }); // 23:00 do dia 2
  await inserirCarga(dados, { marcos: marcos("2026-03-03", 8) }); // 05:00 do dia 3, mesmo turno
  await inserirCarga(dados, { marcos: marcos("2026-03-03", 9) }); // 06:00 do dia 3: já é o turno A
  const [motivo] = await dados.listar("motivosParada");
  await dados.transacao((tx) =>
    tx.inserir("paradas", {
      motivoId: motivo.id, motivoNome: motivo.nome, natureza: motivo.natureza,
      local: { tipo: "tombador", id: t1.id, nome: t1.nome }, cargaId: null, cargaPlaca: null,
      // Das 21:00 às 07:00: oito horas caem no turno.
      inicio: "2026-03-03T00:00:00.000Z", fim: "2026-03-03T10:00:00.000Z",
      observacao: null, abertaPor: "x", encerradaPor: "x",
    }),
  );

  const filtro = { de: "2026-03-02", ate: "2026-03-02", turno: turnoC.id };
  const r = await consultarIndicadores(dados, filtro);
  expect(r.total.descargas).toBe(2);
  expect(r.porParte.map((d) => [d.nome, d.descargas])).toEqual([["02/03/2026", 2]]);
  expect(r.porTurno.map((t) => t.nome)).toEqual(["Turno C"]);
  expect(r.porHora.map((h) => h.id)).toEqual(["22", "23", "00", "01", "02", "03", "04", "05"]);
  expect(r.porHora.filter((h) => h.descargas).map((h) => h.id)).toEqual(["23", "05"]);
  expect((await consultarParadas(dados, filtro)).minutos).toBe(480);
  expect((await consultarParadas(dados, { ...filtro, turno: undefined })).minutos).toBe(180);

  const relatorio = await montarRelatorio(dados, "desempenho", filtro);
  expect(relatorio.resumo[0]).toEqual(["Descargas", "2"]);
  expect(relatorio.filtros).toEqual([["Turno", "Turno C, 22:00 às 06:00"]]);

  // Turno que não existe não pode virar "todos".
  expect((await consultarIndicadores(dados, { ...filtro, turno: "x" })).total.descargas).toBe(0);
});

test("horas e produtos fecham com o total, sem recusadas nem canceladas", async () => {
  const { dados } = novoArmazenamento();
  const [, outro] = await dados.listar("produtos");
  await inserirCarga(dados, { marcos: marcos("2026-03-02", 12) });
  await inserirCarga(dados, { marcos: marcos("2026-03-02", 12), produtoId: outro.id, produtoNome: "Nome antigo", pesoBruto: 90000 });
  const { entrada, fimClassificacao } = marcos("2026-03-02", 12);
  await inserirCarga(dados, { marcos: { entrada, fimClassificacao }, status: "recusada" });
  await inserirCarga(dados, { marcos: { entrada }, status: "cancelada" });

  const r = await consultarIndicadores(dados, { de: "2026-03-02", ate: "2026-03-02" });
  expect([r.total.descargas, r.entradas, r.recusadas]).toEqual([2, 3, 1]);
  expect(r.total.minutosDescarga).toBe(60);
  expect(r.porProduto.map((p) => [p.nome, p.kg])).toEqual([[outro.nome, 80000], [expect.any(String), 40000]]);
  expect(r.porHora).toHaveLength(24);
  expect(r.porHora.find((h) => h.id === "09")).toMatchObject({ descargas: 2, kg: 120000 });
});
