import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { criarArmazenamentoEmArquivo } from "@/lib/dados/arquivo";
import { dadosIniciais } from "@/lib/dados/iniciais";
import type { Armazenamento, Carga, Marcos } from "@/lib/dados/tipos";

export function novoArmazenamento() {
  const caminho = join(mkdtempSync(join(tmpdir(), "graos-")), "sistema.json");
  return { caminho, dados: criarArmazenamentoEmArquivo(caminho, dadosIniciais) };
}

export const autor = { id: "autor-teste", nome: "Pessoa de Teste" };

/** Uma carga já descarregada, para testar consultas sem passar por todas as etapas. */
export async function inserirCarga(
  dados: Armazenamento,
  campos: Partial<Omit<Carga, "id" | "criadoEm" | "atualizadoEm">> & { marcos: Marcos },
) {
  const [produto] = await dados.listar("produtos");
  const [tombador] = await dados.listar("tombadores");
  return dados.transacao(async (tx) =>
    tx.inserir("cargas", {
      numero: (await tx.listar("cargas")).length + 1,
      ticket: null,
      placa: "ABC1D23",
      transportadora: null,
      motorista: null,
      produtoId: produto.id,
      produtoNome: produto.nome,
      pesoBruto: 50000,
      tara: 10000,
      status: "finalizada",
      motivo: null,
      classificacao: null,
      ordemPatio: null,
      tombadorId: tombador.id,
      tombadorNome: tombador.nome,
      checklists: [],
      destinos: [],
      ocorrencias: [],
      ...campos,
    }),
  );
}
