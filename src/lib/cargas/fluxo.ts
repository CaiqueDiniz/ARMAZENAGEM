import type { Permissao } from "../acesso/permissoes";
import type { Carga } from "../dados/tipos";
import { FASES } from "./etapas";

export type EtapaFluxo = {
  id: "portaria" | "classificacao" | "patio" | "tombadores" | "saida";
  rotulo: string;
  /** Vazio na portaria: a entrada registrada já põe a carga na classificação, então ninguém fica parado nela. */
  total: number | null;
  /** O que saiu do caminho normal, como cargas retidas e recusadas. */
  nota: string | null;
  /** Vazio para quem não pode abrir a tela. */
  href: string | null;
};

/** Em que etapa do fluxo está cada carga, pelo número da etapa. */
export type Posicoes = Record<string, number>;

type CargaNoFluxo = Pick<Carga, "id" | "status">;

const IDS: EtapaFluxo["id"][] = ["classificacao", "patio", "tombadores", "saida"];

const contar = (n: number, nome: string) => (n ? `${n} ${nome}${n === 1 ? "" : "s"}` : null);

/** As etapas de FASES, com a mesma contagem, depois da portaria. */
export function montarFluxo(cargas: CargaNoFluxo[], pode: (permissao: Permissao) => boolean): EtapaFluxo[] {
  const total = (...status: Carga["status"][]) => cargas.filter((c) => status.includes(c.status)).length;
  const notas: Partial<Record<EtapaFluxo["id"], string | null>> = {
    classificacao: contar(total("retida"), "retida"),
    saida: contar(total("recusada"), "recusada"),
  };
  return [
    { id: "portaria", rotulo: "Portaria", total: null, nota: null, href: pode("portaria.operar") ? "/portaria" : null },
    ...FASES.map((fase, i) => ({
      id: IDS[i],
      rotulo: fase.rotulo,
      total: total(...fase.status),
      nota: notas[IDS[i]] ?? null,
      href: pode(fase.permissao) ? fase.href : null,
    })),
  ];
}

export function posicoesNoFluxo(cargas: CargaNoFluxo[]): Posicoes {
  const posicoes: Posicoes = {};
  for (const c of cargas) {
    const fase = FASES.findIndex((f) => f.status.includes(c.status));
    if (fase >= 0) posicoes[c.id] = fase + 1;
  }
  return posicoes;
}

/**
 * As cargas que mudaram de etapa entre duas leituras. Quem aparece pela primeira
 * vez veio da portaria. Quem some saiu da unidade ou foi cancelado, e não chega a
 * lugar nenhum do fluxo.
 */
export function movimentacoes(antes: Posicoes, depois: Posicoes): { de: number; para: number }[] {
  return Object.entries(depois).flatMap(([id, para]) => {
    const de = antes[id] ?? 0;
    return de === para ? [] : [{ de, para }];
  });
}

export type Sentido = "ida" | "volta";

/**
 * Que ligações acender. Só entre etapas vizinhas: uma carga recusada vai da
 * classificação direto para a saída, e acender o caminho todo diria que ela
 * passou pelo pátio e pelo tombador.
 */
export function ligacoesUsadas(movimentos: { de: number; para: number }[]): Record<number, Sentido> {
  const usadas: Record<number, Sentido> = {};
  for (const { de, para } of movimentos) {
    if (para - de === 1) usadas[de] = "ida";
    else if (de - para === 1) usadas[para] ??= "volta";
  }
  return usadas;
}
