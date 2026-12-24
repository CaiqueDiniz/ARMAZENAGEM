import { describe, expect, it } from "vitest";
import type { Alerta } from "@/lib/alertas";
import type { Parada } from "@/lib/dados/tipos";
import { dividirEmPaginas, ocorrenciasDoPainel } from "@/lib/painel";

const alerta = (dados: Partial<Alerta>): Alerta => ({
  chave: "c1-patio",
  texto: "ABC-1234 espera demais no pátio",
  detalhe: "Soja, carga 7",
  desde: "2026-12-24T01:00:00.000Z",
  limite: 120,
  href: "/cargas/c1",
  placa: "ABC1234",
  ...dados,
});

const parada = (id: string, local: Parada["local"]) =>
  ({ id, local, motivoNome: "Falta de energia", inicio: "2026-12-24T02:00:00.000Z", fim: null }) as Parada;

describe("ocorrências do painel", () => {
  it("separa a placa ou o equipamento do tipo de ocorrência", () => {
    const [caminhao, equipamento] = ocorrenciasDoPainel(
      [alerta({}), alerta({ chave: "p1-parada", texto: "Parada longa: Silo 3", placa: null, detalhe: "Rosca travada" })],
      [],
    );
    expect(caminhao).toMatchObject({ alvo: "ABC-1234", tipo: "Espera demais no pátio", cor: "vermelho" });
    expect(equipamento).toMatchObject({ alvo: "Silo 3", tipo: "Parada longa", detalhe: "Rosca travada", cor: "ambar" });
  });

  it("começa pelo alerta mais atrasado e não repete paradas que já aparecem em outro lugar", () => {
    const alertas = [alerta({}), alerta({ chave: "p1-parada", texto: "Parada longa: Silo 3", placa: null }), alerta({ chave: "c2-patio" })];
    const paradas = [
      parada("p1", { tipo: "silo", id: "s3", nome: "Silo 3" }),
      parada("p2", { tipo: "setor", id: "unidade", nome: "Unidade toda" }),
      parada("p3", { tipo: "tombador", id: "t1", nome: "Tombador 1" }),
    ];
    expect(ocorrenciasDoPainel(alertas, paradas).map((o) => o.chave)).toEqual([
      "c1-patio",
      "p2-andamento",
      "p1-parada",
      "c2-patio",
    ]);
    expect(ocorrenciasDoPainel([], paradas).map((o) => o.chave)).toEqual(["p1-andamento", "p2-andamento"]);
    expect(ocorrenciasDoPainel([], [])).toEqual([]);
  });
});

describe("páginas do painel", () => {
  it("mostra todos os itens uma vez, sem deixar um sozinho na última página", () => {
    for (let total = 0; total <= 60; total++) {
      for (const porPagina of [3, 4, 6, 9]) {
        const paginas = dividirEmPaginas(total, porPagina);
        const indices = paginas.flatMap(({ inicio, fim }) => Array.from({ length: fim - inicio }, (_, i) => inicio + i));
        expect(indices).toEqual(Array.from({ length: total }, (_, i) => i));
        const tamanhos = paginas.map((p) => p.fim - p.inicio);
        expect(Math.max(...tamanhos)).toBeLessThanOrEqual(porPagina);
        expect(Math.max(...tamanhos) - Math.min(...tamanhos)).toBeLessThanOrEqual(1);
      }
    }
  });
});
