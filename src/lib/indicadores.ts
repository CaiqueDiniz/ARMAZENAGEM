import { lerLimites } from "./cadastros/alertas";
import { listarCadastro } from "./cadastros/servico";
import { INTERVALOS, minutosEntre, pesoLiquido } from "./cargas/etapas";
import type { Carga, Leitura, LimitesAlerta, Parada, Turno } from "./dados/tipos";
import { diaDaUnidade, diaDoTurno, horaDaUnidade, limitesDoPeriodo, somarDias, turnoDoHorario } from "./datas";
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
  /** Soma do tempo registrado de descarga. */
  minutosDescarga: number;
  medias: TemposDaCarga;
  /** Quantas passaram do limite, entre as medidas. */
  acima: Partial<Record<ChaveTempo, { cargas: number; de: number }>>;
};

type Medida = { carga: Carga; tempos: TemposDaCarga };

function consolidar(id: string, nome: string, medidas: Medida[], limites: LimitesAlerta): Grupo {
  const grupo: Grupo = { id, nome, descargas: medidas.length, kg: 0, semPeso: 0, minutosDescarga: 0, medias: {} as TemposDaCarga, acima: {} };
  for (const { carga, tempos } of medidas) {
    grupo.minutosDescarga += tempos.descarga ?? 0;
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

/** Com turno, os dias do período são os dias em que o turno começou. */
export type FiltroIndicadores = { de: string; ate: string; produto?: string; tombador?: string; turno?: string };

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

/** As horas do dia ou só as do turno, na ordem em que passam. */
function horasDoDia(turno: Turno | undefined): { id: string; nome: string }[] {
  const minutos = (hora: string) => Number(hora.slice(0, 2)) * 60 + Number(hora.slice(3));
  const inicio = turno ? minutos(turno.inicio) : 0;
  const duracao = (turno && (minutos(turno.fim) - inicio + 1440) % 1440) || 1440;
  const quantas = Math.min(24, Math.ceil(((inicio % 60) + duracao) / 60));
  return Array.from({ length: quantas }, (_, i) => {
    const hora = String((Math.floor(inicio / 60) + i) % 24).padStart(2, "0");
    return { id: hora, nome: `${hora}:00 às ${hora}:59` };
  });
}

const escreverParte = (parte: string) => parte.split("-").reverse().join("/");

/**
 * Consolida as cargas descarregadas no período, pela data do fim da descarga.
 * A mesma regra vale para todos os números, então eles sempre fecham entre si.
 */
export async function consultarIndicadores(dados: Leitura, filtro: FiltroIndicadores) {
  const { inicio, fim } = limitesDoPeriodo(filtro.de, filtro.ate);
  const [cargas, paradas, limites, turnos, tombadores, produtos] = await Promise.all([
    dados.listar("cargas"),
    dados.listar("paradas"),
    lerLimites(dados),
    dados.listar("turnos"),
    listarCadastro(dados, "tombadores"),
    listarCadastro(dados, "produtos"),
  ]);
  const turno = turnos.find((t) => t.id === filtro.turno && t.ativo);
  const fimDaBusca = filtro.turno ? fim + 86400000 : fim;
  const noPeriodo = (iso: string | undefined) => {
    const momento = Date.parse(iso ?? "");
    if (!(momento >= inicio && momento < fimDaBusca)) return false;
    if (!filtro.turno) return true;
    const data = new Date(momento);
    if (!turno || turnoDoHorario(turnos, horaDaUnidade(data))?.id !== turno.id) return false;
    const dia = diaDoTurno(turno, data);
    return dia >= filtro.de && dia <= filtro.ate;
  };
  const doFiltro = cargas.filter(
    (c) =>
      (!filtro.produto || c.produtoId === filtro.produto) && (!filtro.tombador || c.tombadorId === filtro.tombador),
  );
  const paradasQueContam = paradas
    .filter((p) => p.local.tipo !== "silo")
    .map((parada) => ({ parada, de: Date.parse(parada.inicio), ate: parada.fim ? Date.parse(parada.fim) : Infinity }))
    .filter((p) => p.de < fimDaBusca && p.ate > inicio - 86400000);
  /** Só as que pegam a descarga: com muitas cargas, comparar todas com todas demora. */
  const paradasDa = ({ marcos }: Carga) => {
    const [de, ate] = [Date.parse(marcos.inicioDescarga ?? ""), Date.parse(marcos.fimDescarga ?? "")];
    return paradasQueContam.filter((p) => p.de < ate && p.ate > de).map((p) => p.parada);
  };
  const medidas = doFiltro
    .filter((c) => noPeriodo(c.marcos.fimDescarga))
    .map((carga) => ({ carga, tempos: medirTempos(carga, paradasDa(carga)) }));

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
  const porParte = separar((c) => {
    const data = new Date(c.marcos.fimDescarga!);
    return (turno ? diaDoTurno(turno, data) : diaDaUnidade(data)).slice(0, porMes ? 7 : 10);
  });
  const porHora = separar((c) => horaDaUnidade(new Date(c.marcos.fimDescarga!)).slice(0, 2));

  const porProduto = separar((c) => c.produtoId);
  const listaProdutos = [...porProduto].map(([id, [{ carga }]]) => ({
    id,
    nome: String(produtos.find((p) => p.id === id)?.nome ?? carga.produtoNome),
  }));

  const FORA = "fora";
  const porTurno = separar(
    (c) => turnoDoHorario(turnos, horaDaUnidade(new Date(c.marcos.fimDescarga!)))?.id ?? FORA,
  );
  const listaTurnos = [
    ...turnos.filter((t) => t.ativo && (!filtro.turno || t.id === filtro.turno)).sort((a, b) => a.inicio.localeCompare(b.inicio)),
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
    /** O período somado por hora do dia. */
    porHora: horasDoDia(turno).map(grupo(porHora)),
    /** Só os produtos descarregados, do maior volume para o menor. */
    porProduto: listaProdutos.map(grupo(porProduto)).sort((a, b) => b.kg - a.kg || a.nome.localeCompare(b.nome, "pt-BR")),
    porTurno: listaTurnos.map(grupo(porTurno)),
    porTombador: listaTombadores.map(grupo(porTombador)),
    limites,
  };
}

export type Indicadores = Awaited<ReturnType<typeof consultarIndicadores>>;
