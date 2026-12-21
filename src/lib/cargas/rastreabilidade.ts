import type { Carga, Leitura } from "../dados/tipos";
import { limitesDoPeriodo } from "../datas";
import { pesoLiquido } from "./etapas";

export type FiltroRecebimentos = {
  de: string;
  ate: string;
  silo?: string;
  produto?: string;
  tombador?: string;
  placa?: string;
};

/** A parte de uma carga que foi para um silo. O peso é nulo quando a carga saiu sem pesagem. */
export type Recebimento = {
  carga: Carga;
  siloId: string;
  siloNome: string;
  percentual: number;
  kg: number | null;
};

export type ResumoSilo = { id: string; nome: string; cargas: number; kg: number; semPeso: number };

const POR_PAGINA = 30;

/** O que cada silo recebeu, pela data do fim da descarga e pelo destino já corrigido. */
export async function consultarRecebimentos(dados: Leitura, filtro: FiltroRecebimentos, pagina = 1, porPagina = POR_PAGINA) {
  const { inicio, fim } = limitesDoPeriodo(filtro.de, filtro.ate);
  const placa = (filtro.placa ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  const recebimentos: Recebimento[] = (await dados.listar("cargas"))
    .filter((c) => {
      const momento = Date.parse(c.marcos.fimDescarga ?? "");
      return (
        momento >= inicio &&
        momento < fim &&
        (!filtro.produto || c.produtoId === filtro.produto) &&
        (!filtro.tombador || c.tombadorId === filtro.tombador) &&
        c.placa.includes(placa)
      );
    })
    .sort((a, b) => (b.marcos.fimDescarga ?? "").localeCompare(a.marcos.fimDescarga ?? ""))
    .flatMap((carga) => {
      const liquido = pesoLiquido(carga);
      return carga.destinos
        .filter((d) => !filtro.silo || d.siloId === filtro.silo)
        .map((d) => ({ carga, ...d, kg: liquido === null ? null : Math.round((liquido * d.percentual) / 100) }));
    });

  const silos = new Map<string, ResumoSilo>();
  for (const r of recebimentos) {
    const s = silos.get(r.siloId) ?? { id: r.siloId, nome: r.siloNome, cargas: 0, kg: 0, semPeso: 0 };
    silos.set(r.siloId, {
      ...s,
      cargas: s.cargas + 1,
      kg: s.kg + (r.kg ?? 0),
      semPeso: s.semPeso + (r.kg === null ? 1 : 0),
    });
  }

  const paginas = Math.max(1, Math.ceil(recebimentos.length / porPagina));
  const atual = Math.min(Math.max(1, pagina), paginas);
  return {
    recebimentos: recebimentos.slice((atual - 1) * porPagina, atual * porPagina),
    porSilo: [...silos.values()].sort((a, b) => b.kg - a.kg || b.cargas - a.cargas),
    cargas: new Set(recebimentos.map((r) => r.carga.id)).size,
    kg: recebimentos.reduce((s, r) => s + (r.kg ?? 0), 0),
    semPeso: new Set(recebimentos.filter((r) => r.kg === null).map((r) => r.carga.id)).size,
    pagina: atual,
    paginas,
  };
}
