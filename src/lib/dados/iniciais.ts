import { randomUUID } from "node:crypto";
import type { Colecoes, Dados, NomeColecao, Registro } from "./tipos";

/**
 * Cadastros de exemplo para o sistema abrir utilizável. Nomes, capacidades,
 * limites de classificação e horários de turno são ilustrativos e devem ser
 * conferidos com a unidade.
 */
export function dadosIniciais(): Dados {
  const agora = new Date().toISOString();

  function montar<C extends NomeColecao>(itens: Omit<Colecoes[C], keyof Registro>[]): Colecoes[C][] {
    return itens.map(
      (item) => ({ id: randomUUID(), ...item, criadoEm: agora, atualizadoEm: agora }) as unknown as Colecoes[C],
    );
  }

  const ativo = true;
  const produtos = montar<"produtos">([
    { nome: "Soja", codigo: null, ativo },
    { nome: "Milho", codigo: null, ativo },
  ]);
  const [soja, milho] = produtos;

  const classificacao = (produtoId: string, itens: [nome: string, limite: number][]) =>
    itens.map(([nome, limite], i) => ({ nome, produtoId, unidade: "%", limite, ordem: i + 1, ativo }));

  return {
    usuarios: [],
    sessoes: [],
    produtos,
    itensClassificacao: montar<"itensClassificacao">([
      ...classificacao(soja.id, [
        ["Umidade", 14],
        ["Impurezas", 1],
        ["Avariados", 8],
        ["Esverdeados", 8],
        ["Quebrados", 30],
      ]),
      ...classificacao(milho.id, [
        ["Umidade", 14],
        ["Impurezas", 1],
        ["Avariados", 6],
        ["Quebrados", 3],
      ]),
    ]),
    tombadores: montar<"tombadores">(
      ["Tombador 1", "Tombador 2", "Tombador 3"].map((nome) => ({
        nome,
        situacao: "operando" as const,
        observacao: null,
        ativo,
      })),
    ),
    silos: montar<"silos">([
      { nome: "Silo 1", local: "silo", capacidade: 5000, produtoId: soja.id, situacao: "operando", ativo },
      { nome: "Silo 2", local: "silo", capacidade: 5000, produtoId: soja.id, situacao: "operando", ativo },
      { nome: "Silo 3", local: "silo", capacidade: 5000, produtoId: milho.id, situacao: "operando", ativo },
      { nome: "Armazém 1", local: "armazem", capacidade: 20000, produtoId: null, situacao: "operando", ativo },
    ]),
    motivosParada: montar<"motivosParada">([
      { nome: "Falta de caminhão", natureza: "nao_programada", ativo },
      { nome: "Falha ou quebra de equipamento", natureza: "nao_programada", ativo },
      { nome: "Manutenção programada", natureza: "programada", ativo },
      { nome: "Limpeza operacional", natureza: "programada", ativo },
      { nome: "Interrupção do fluxo de grãos", natureza: "nao_programada", ativo },
    ]),
    itensChecklist: montar<"itensChecklist">(
      [
        "Caminhão posicionado e freado na plataforma",
        "Motorista fora da cabine e da área de risco",
        "Travas e calços da plataforma acionados",
        "Tampa traseira aberta",
        "Moega liberada para receber o produto",
      ].map((nome, i) => ({ nome, obrigatorio: true, ordem: i + 1, ativo })),
    ),
    turnos: montar<"turnos">([
      { nome: "Turno A", inicio: "06:00", fim: "14:00", ativo },
      { nome: "Turno B", inicio: "14:00", fim: "22:00", ativo },
      { nome: "Turno C", inicio: "22:00", fim: "06:00", ativo },
    ]),
    limitesAlerta: montar<"limitesAlerta">([
      { classificacao: 30, patio: 120, esperaTombador: 30, descarga: 40, permanencia: 360, parada: 30 },
    ]),
    veiculos: [],
    cargas: [],
    eventosCarga: [],
    paradas: [],
    auditoria: [],
  };
}
