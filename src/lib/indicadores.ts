import { lerLimites } from "./cadastros/alertas";
import { listarCadastro } from "./cadastros/servico";
import { INTERVALOS, minutosEntre, pesoLiquido } from "./cargas/etapas";
import type { Carga, Leitura, LimitesAlerta, Parada } from "./dados/tipos";
import { diaDaUnidade, horaDaUnidade, limitesDoPeriodo, somarDias, turnoDoHorario } from "./datas";
import { minutosInterrompidos } from "./paradas/consulta";

/** Na ordem do fluxo. Interrupção e tempo efetivo são partes da descarga. */
export const TEMPOS = [
  ...INTERVALOS.slice(0, 4).map((i) => ({ chave: i.limite, rotulo: i.rotulo })),
  { chave: "interrupcao", rotulo: "Interrupção" },
  { chave: "efetivo", rotulo: "Descarga efetiva" },
  { chave: "permanencia", rotulo: "Permanência total" },
] as const;

export type ChaveTempo = (typeof TEMPOS)[number]["chave"];
export type TemposDaCarga = Record<ChaveTempo, number | null>;

/** Minutos de cada etapa de uma carga. Nulo quando a etapa não tem começo e fim registrados. */
export function medirTempos(carga: Carga, paradas: Parada[]): TemposDaCarga {
  const tempos = {} as TemposDaCarga;
  for (const { limite, inicio, fim } of INTERVALOS) {
    const [de, ate] = [carga.marcos[inicio], carga.marcos[fim]];
    tempos[limite] = de && ate ? minutosEntre(de, ate) : null;
  }
  const { descarga } = tempos;
  tempos.interrupcao = descarga === null ? null : minutosInterrompidos(carga, paradas);
  tempos.efetivo = descarga === null ? null : Math.max(0, descarga - (tempos.interrupcao ?? 0));
  return tempos;
}

export type Grupo = {
  id: string;
  nome: string;
  descargas: number;
  kg: number;
  /** Cargas fora da soma do peso, por falta de pesagem. */
  semPeso: number;
  medias: TemposDaCarga;
  /** Quantas passaram do limite, entre as medidas. */
  acima: Partial<Record<ChaveTempo, { cargas: number; de: number }>>;
};

type Medida = { carga: Carga; tempos: TemposDaCarga };

function consolidar(id: string, nome: string, medidas: Medida[], limites: LimitesAlerta): Grupo {
  const grupo: Grupo = { id, nome, descargas: medidas.length, kg: 0, semPeso: 0, medias: {} as TemposDaCarga, acima: {} };
  for (const { carga } of medidas) {
    const kg = pesoLiquido(carga);
    if (kg === null) grupo.semPeso++;
    else grupo.kg += kg;
  }
  for (const { chave } of TEMPOS) {
    const valores = medidas.map((m) => m.tempos[chave]).filter((v) => v !== null);
    grupo.medias[chave] = valores.length ? Math.round(valores.reduce((s, v) => s + v, 0) / valores.length) : null;
    if (chave !== "interrupcao" && chave !== "efetivo") {
      grupo.acima[chave] = { cargas: valores.filter((v) => v > limites[chave]).length, de: valores.length };
    }
  }
  return grupo;
}

export type FiltroIndicadores = { de: string; ate: string; produto?: string; tombador?: string };

/** Acima disso, o gráfico por dia vira por mês. */
const MAXIMO_DIAS = 45;

/** Dias do período, ou meses quando ele é longo, inclusive os que não tiveram movimento. */
function partesDoPeriodo(de: string, ate: string): { porMes: boolean; partes: string[] } {
  const dias = Math.round((Date.parse(ate) - Date.parse(de)) / 86400000) + 1;
  if (dias <= MAXIMO_DIAS) {
    return { porMes: false, partes: Array.from({ length: Math.max(0, dias) }, (_, i) => somarDias(de, i)) };
  }
  const partes: string[] = [];
  let [ano, mes] = de.split("-").map(Number);
  for (let chave = de.slice(0, 7); chave <= ate.slice(0, 7); ) {
    partes.push(chave);
    if (++mes > 12) [ano, mes] = [ano + 1, 1];
    chave = `${ano}-${String(mes).padStart(2, "0")}`;
  }
  return { porMes: true, partes };
}

const escreverParte = (parte: string) => parte.split("-").reverse().join("/");

/**
 * Consolida as cargas descarregadas no período, pela data do fim da descarga.
 * A mesma regra vale para todos os números, então eles sempre fecham entre si.
 */
export async function consultarIndicadores(dados: Leitura, filtro: FiltroIndicadores) {
  const { inicio, fim } = limitesDoPeriodo(filtro.de, filtro.ate);
  const [cargas, paradas, limites, turnos, tombadores] = await Promise.all([
    dados.listar("cargas"),
    dados.listar("paradas"),
    lerLimites(dados),
    dados.listar("turnos"),
    listarCadastro(dados, "tombadores"),
  ]);
  const noPeriodo = (iso: string | undefined) => {
    const momento = Date.parse(iso ?? "");
    return momento >= inicio && momento < fim;
  };
  const doFiltro = cargas.filter(
    (c) =>
      (!filtro.produto || c.produtoId === filtro.produto) && (!filtro.tombador || c.tombadorId === filtro.tombador),
  );
  const paradasQueContam = paradas.filter(
    (p) => p.local.tipo !== "silo" && Date.parse(p.inicio) < fim && (!p.fim || Date.parse(p.fim) > inicio - 86400000),
  );
  const medidas = doFiltro
    .filter((c) => noPeriodo(c.marcos.fimDescarga))
    .map((carga) => ({ carga, tempos: medirTempos(carga, paradasQueContam) }));

  const separar = (chave: (c: Carga) => string) => {
    const grupos = new Map<string, Medida[]>();
    for (const m of medidas) {
      const id = chave(m.carga);
      const grupo = grupos.get(id);
      if (grupo) grupo.push(m);
      else grupos.set(id, [m]);
    }
    return grupos;
  };

  const { porMes, partes } = partesDoPeriodo(filtro.de, filtro.ate);
  const porParte = separar((c) => diaDaUnidade(new Date(c.marcos.fimDescarga!)).slice(0, porMes ? 7 : 10));

  const FORA = "fora";
  const porTurno = separar(
    (c) => turnoDoHorario(turnos, horaDaUnidade(new Date(c.marcos.fimDescarga!)))?.id ?? FORA,
  );
  const listaTurnos = [
    ...turnos.filter((t) => t.ativo).sort((a, b) => a.inicio.localeCompare(b.inicio)),
    ...(porTurno.has(FORA) ? [{ id: FORA, nome: "Fora dos turnos" }] : []),
  ];

  const porTombador = separar((c) => c.tombadorId ?? FORA);
  const listaTombadores = tombadores.filter(
    (t) => (!filtro.tombador || t.id === filtro.tombador) && (t.ativo || porTombador.has(t.id)),
  );

  const grupo = (grupos: Map<string, Medida[]>) => (g: { id: string; nome: string }) =>
    consolidar(g.id, g.nome, grupos.get(g.id) ?? [], limites);

  return {
    total: consolidar("total", "Total", medidas, limites),
    entradas: doFiltro.filter((c) => c.status !== "cancelada" && noPeriodo(c.marcos.entrada)).length,
    recusadas: doFiltro.filter((c) => c.marcos.fimClassificacao && c.status === "recusada" && noPeriodo(c.marcos.fimClassificacao)).length,
    porMes,
    porParte: partes.map((p) => ({ id: p, nome: escreverParte(p) })).map(grupo(porParte)),
    porTurno: listaTurnos.map(grupo(porTurno)),
    porTombador: listaTombadores.map(grupo(porTombador)),
    limites,
  };
}

export type Indicadores = Awaited<ReturnType<typeof consultarIndicadores>>;
