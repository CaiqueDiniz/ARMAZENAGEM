import { expect, test } from "vitest";
import type { Parada, Silo } from "@/lib/dados/tipos";
import { situacaoDoSilo } from "@/lib/paradas/silo";

const silo = (situacao: Silo["situacao"] = "operando") => ({ id: "s1", situacao }) as Silo;
const parada = (id: string, fim: string | null = null) => ({ local: { tipo: "silo", id }, fim }) as Parada;

test("a situação do silo sai do cadastro e das paradas abertas", () => {
  expect(situacaoDoSilo(silo(), []).estado).toBe("operando");
  expect(situacaoDoSilo(silo(), [parada("s2"), parada("s1", "2026-12-24T10:00:00.000Z")]).estado).toBe("operando");
  expect(situacaoDoSilo(silo(), [parada("s1")]).estado).toBe("parado");
  expect(situacaoDoSilo(silo("manutencao"), []).estado).toBe("manutencao");
  const ambos = situacaoDoSilo(silo("manutencao"), [parada("s1")]);
  expect(ambos.estado).toBe("manutencao");
  expect(ambos.parada).toBeDefined();
});
