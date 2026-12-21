import type { Carga, LimitesAlerta, Marcos, StatusCarga } from "../dados/tipos";
import type { Permissao } from "../acesso/permissoes";
import type { ChaveLimite } from "../cadastros/alertas";
import type { CorSelo } from "@/componentes/selo";

export const STATUS: Record<StatusCarga, { rotulo: string; cor: CorSelo }> = {
  aguardando_classificacao: { rotulo: "Aguardando classificação", cor: "neutro" },
  em_classificacao: { rotulo: "Em classificação", cor: "azul" },
  patio: { rotulo: "Aguardando no pátio", cor: "neutro" },
  convocado: { rotulo: "Convocado para tombador", cor: "azul" },
  encaminhado: { rotulo: "A caminho do tombador", cor: "azul" },
  no_tombador: { rotulo: "Aguardando descarga no tombador", cor: "azul" },
  em_descarga: { rotulo: "Em descarga", cor: "azul" },
  descarregada: { rotulo: "Descarga concluída", cor: "verde" },
  finalizada: { rotulo: "Operação finalizada", cor: "verde" },
  retida: { rotulo: "Carga retida", cor: "ambar" },
  recusada: { rotulo: "Carga recusada", cor: "vermelho" },
  cancelada: { rotulo: "Cancelada", cor: "neutro" },
};

export const LISTA_STATUS = Object.keys(STATUS) as StatusCarga[];

/** Já foi chamado para um tombador e ainda não terminou a descarga. */
export const NO_TOMBADOR: StatusCarga[] = ["convocado", "encaminhado", "no_tombador", "em_descarga"];

export const naUnidade = (c: Pick<Carga, "status" | "marcos">) => c.status !== "cancelada" && !c.marcos.saida;

/** Como a tela inicial agrupa os caminhões que estão na unidade. */
export const FASES: { rotulo: string; status: StatusCarga[]; href: string; permissao: Permissao }[] = [
  { rotulo: "Classificação", status: ["aguardando_classificacao", "em_classificacao", "retida"], href: "/classificacao", permissao: "classificacao.operar" },
  { rotulo: "Pátio", status: ["patio", "convocado"], href: "/patio", permissao: "patio.operar" },
  { rotulo: "Tombadores", status: ["encaminhado", "no_tombador", "em_descarga"], href: "/tombadores", permissao: "tombador.operar" },
  { rotulo: "Saída", status: ["descarregada", "recusada"], href: "/portaria", permissao: "portaria.operar" },
];

type Intervalo = { rotulo: string; inicio: keyof Marcos; fim: keyof Marcos; limite: ChaveLimite };

/** Os indicadores de tempo do projeto, medidos entre dois marcos da carga. */
export const INTERVALOS: Intervalo[] = [
  { rotulo: "Classificação", inicio: "inicioClassificacao", fim: "fimClassificacao", limite: "classificacao" },
  { rotulo: "Pátio", inicio: "entradaPatio", fim: "saidaPatio", limite: "patio" },
  { rotulo: "Espera no tombador", inicio: "chegadaTombador", fim: "inicioDescarga", limite: "esperaTombador" },
  { rotulo: "Descarga", inicio: "inicioDescarga", fim: "fimDescarga", limite: "descarga" },
  { rotulo: "Permanência total", inicio: "entrada", fim: "saida", limite: "permanencia" },
];

export const minutosEntre = (inicio: string, fim: string) =>
  Math.max(0, Math.floor((Date.parse(fim) - Date.parse(inicio)) / 60000));

const ESPERA: Partial<Record<StatusCarga, { desde: keyof Marcos; limite?: ChaveLimite }>> = {
  aguardando_classificacao: { desde: "entrada" },
  em_classificacao: { desde: "inicioClassificacao", limite: "classificacao" },
  retida: { desde: "fimClassificacao" },
  recusada: { desde: "fimClassificacao" },
  patio: { desde: "entradaPatio", limite: "patio" },
  convocado: { desde: "entradaPatio", limite: "patio" },
  encaminhado: { desde: "saidaPatio" },
  no_tombador: { desde: "chegadaTombador", limite: "esperaTombador" },
  em_descarga: { desde: "inicioDescarga", limite: "descarga" },
  descarregada: { desde: "fimDescarga" },
};

/** Desde quando a carga está na etapa atual e a partir de quantos minutos é atraso. */
export function esperaAtual(
  carga: Pick<Carga, "status" | "marcos">,
  limites: LimitesAlerta,
): { desde: string; limite: number | null; etapa: ChaveLimite | null } | null {
  const espera = ESPERA[carga.status];
  if (!espera || !naUnidade(carga)) return null;
  return {
    desde: carga.marcos[espera.desde] ?? carga.marcos.entrada,
    limite: espera.limite ? limites[espera.limite] : null,
    etapa: espera.limite ?? null,
  };
}

/** O último checklist aprovado só vale para a chegada atual, no tombador atual. */
export function checklistAprovado(carga: Carga): boolean {
  const ultimo = carga.checklists.at(-1);
  return Boolean(
    ultimo?.aprovado && carga.marcos.chegadaTombador && ultimo.em >= carga.marcos.chegadaTombador,
  );
}

export const pesoLiquido = (c: Pick<Carga, "pesoBruto" | "tara">) =>
  c.pesoBruto !== null && c.tara !== null ? c.pesoBruto - c.tara : null;
