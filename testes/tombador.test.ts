import { expect, test } from "vitest";
import type { CargaNaTela } from "@/componentes/lista-cargas";
import { situacaoDoTombador } from "@/lib/cargas/tombador";
import type { Parada, StatusCarga, Tombador } from "@/lib/dados/tipos";

const tombador = (situacao: Tombador["situacao"] = "operando") => ({ id: "t1", situacao }) as Tombador;
const carga = (id: string, status: StatusCarga, tombadorId = "t1") =>
  ({ carga: { id, status, tombadorId }, espera: null }) as CargaNaTela;
const parada = (id: string, fim: string | null = null) => ({ local: { tipo: "tombador", id }, fim }) as Parada;

test("cada estado registrado corresponde a uma situação do tombador", () => {
  const estado = (...cargas: CargaNaTela[]) => situacaoDoTombador(tombador(), cargas, []).estado;
  expect(estado()).toBe("livre");
  expect(estado(carga("a", "convocado"), carga("b", "encaminhado"))).toBe("livre");
  expect(estado(carga("a", "no_tombador"))).toBe("ocupado");
  expect(estado(carga("a", "no_tombador"), carga("b", "em_descarga"))).toBe("descarregando");
  expect(estado(carga("a", "descarregada"))).toBe("livre");
  expect(estado(carga("a", "em_descarga", "t2"))).toBe("livre");
});

test("parada e manutenção aparecem antes da carga, que continua no tombador", () => {
  const cargas = [carga("a", "em_descarga"), carga("b", "convocado")];
  const parado = situacaoDoTombador(tombador(), cargas, [parada("t1")]);
  expect(parado).toMatchObject({ estado: "parado", emDescarga: true, aCaminho: 1 });
  expect(parado.atual?.carga.id).toBe("a");
  expect(situacaoDoTombador(tombador("manutencao"), cargas, [parada("t1")]).estado).toBe("manutencao");
  expect(situacaoDoTombador(tombador(), cargas, [parada("t1", "2026-12-24T10:00:00.000Z")]).estado).toBe("descarregando");
  expect(situacaoDoTombador(tombador(), cargas, [parada("t2")]).estado).toBe("descarregando");
});
