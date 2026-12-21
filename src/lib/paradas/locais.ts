import type { Leitura, LocalParada } from "../dados/tipos";
import { listarCadastro } from "../cadastros/servico";

export const UNIDADE = "unidade";

const SETORES = [
  { id: UNIDADE, nome: "Unidade toda" },
  { id: "portaria", nome: "Portaria" },
  { id: "classificacao", nome: "Classificação" },
  { id: "patio", nome: "Pátio" },
  { id: "transporte", nome: "Transporte até os silos" },
];

/** Como o local aparece nos formulários e filtros: "tombador:<id>". */
export const codigoDo = (local: Pick<LocalParada, "tipo" | "id">) => `${local.tipo}:${local.id}`;

export type GrupoLocais = { rotulo: string; locais: LocalParada[] };

/** O que pode parar, separado em grupos para a lista de escolha. */
export async function listarLocais(dados: Leitura): Promise<GrupoLocais[]> {
  const [tombadores, silos] = await Promise.all([
    listarCadastro(dados, "tombadores"),
    listarCadastro(dados, "silos"),
  ]);
  const ativos = (tipo: LocalParada["tipo"], cadastro: typeof silos) =>
    cadastro.filter((c) => c.ativo).map((c) => ({ tipo, id: c.id, nome: c.nome }));
  return [
    { rotulo: "Tombadores", locais: ativos("tombador", tombadores) },
    { rotulo: "Silos e armazéns", locais: ativos("silo", silos) },
    { rotulo: "Setores", locais: SETORES.map((s) => ({ tipo: "setor" as const, ...s })) },
  ];
}
