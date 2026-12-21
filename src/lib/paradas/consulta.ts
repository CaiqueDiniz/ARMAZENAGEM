import type { Carga, Leitura, Parada } from "../dados/tipos";
import { limitesDoPeriodo } from "../datas";
import { codigoDo, UNIDADE } from "./locais";

const MINUTO_MS = 60000;

/** Só a do próprio equipamento. A parada da unidade toda é informada, mas não trava cada tombador. */
export const paradaAbertaEm = (paradas: Parada[], equipamentoId: string) =>
  paradas.find((p) => !p.fim && p.local.id === equipamentoId);

export async function paradasAbertas(dados: Leitura): Promise<Parada[]> {
  return (await dados.listar("paradas")).filter((p) => !p.fim).sort((a, b) => a.inicio.localeCompare(b.inicio));
}

/** Milissegundos da parada que caem dentro do intervalo. */
function trecho(p: Parada, inicio: number, fim: number, agora: number): [number, number] | null {
  const de = Math.max(Date.parse(p.inicio), inicio);
  const ate = Math.min(p.fim ? Date.parse(p.fim) : agora, fim);
  return ate > de ? [de, ate] : null;
}

/**
 * Minutos em que a descarga ficou interrompida. Paradas ao mesmo tempo, como a
 * do tombador e a da unidade toda, contam uma vez só.
 */
export function minutosInterrompidos(
  carga: Pick<Carga, "tombadorId" | "marcos">,
  paradas: Parada[],
  agora = Date.now(),
): number {
  const { inicioDescarga, fimDescarga } = carga.marcos;
  if (!inicioDescarga) return 0;
  const fim = fimDescarga ? Date.parse(fimDescarga) : agora;
  const trechos = paradas
    .filter((p) => p.local.id === carga.tombadorId || (p.local.tipo === "setor" && p.local.id === UNIDADE))
    .flatMap((p) => {
      const t = trecho(p, Date.parse(inicioDescarga), fim, agora);
      return t ? [t] : [];
    })
    .sort((a, b) => a[0] - b[0]);
  let total = 0;
  let contadoAte = 0;
  for (const [de, ate] of trechos) {
    total += Math.max(0, ate - Math.max(de, contadoAte));
    contadoAte = Math.max(contadoAte, ate);
  }
  return Math.floor(total / MINUTO_MS);
}

export type FiltroParadas = { de: string; ate: string; local?: string; motivo?: string };
export type ResumoParadas = { nome: string; vezes: number; minutos: number };

export async function consultarParadas(dados: Leitura, filtro: FiltroParadas, agora = Date.now()) {
  const { inicio, fim } = limitesDoPeriodo(filtro.de, filtro.ate);
  const paradas = (await dados.listar("paradas"))
    .filter((p) => (!filtro.local || codigoDo(p.local) === filtro.local) && (!filtro.motivo || p.motivoId === filtro.motivo))
    .flatMap((p) => {
      const t = trecho(p, inicio, fim, agora);
      // Uma parada que acabou de começar ainda não tem duração, mas já conta.
      const comecouAgora = !p.fim && Date.parse(p.inicio) < fim && Date.parse(p.inicio) >= inicio;
      return t || comecouAgora ? [{ ...p, minutos: t ? Math.floor((t[1] - t[0]) / MINUTO_MS) : 0 }] : [];
    })
    .sort((a, b) => b.inicio.localeCompare(a.inicio));

  const agrupar = (chave: (p: Parada) => [id: string, nome: string]): ResumoParadas[] => {
    const grupos = new Map<string, ResumoParadas>();
    // Da mais nova para a mais antiga: se o cadastro mudou de nome, vale o atual.
    for (const p of paradas) {
      const [id, nome] = chave(p);
      const grupo = grupos.get(id) ?? { nome, vezes: 0, minutos: 0 };
      grupos.set(id, { ...grupo, vezes: grupo.vezes + 1, minutos: grupo.minutos + p.minutos });
    }
    return [...grupos.values()].sort((a, b) => b.minutos - a.minutos || b.vezes - a.vezes);
  };

  const somar = (lista: typeof paradas) => lista.reduce((s, p) => s + p.minutos, 0);
  return {
    paradas,
    porMotivo: agrupar((p) => [p.motivoId, p.motivoNome]),
    porLocal: agrupar((p) => [codigoDo(p.local), p.local.nome]),
    minutos: somar(paradas),
    minutosNaoProgramados: somar(paradas.filter((p) => p.natureza === "nao_programada")),
  };
}
