import type { CargaNaTela } from "@/componentes/lista-cargas";
import { lerLimites } from "../cadastros/alertas";
import type { Leitura, StatusCarga } from "../dados/tipos";
import { diaDaUnidade } from "../datas";
import { simplificar } from "../texto";
import { esperaAtual, naUnidade } from "./etapas";

/** Cargas que ainda estão na unidade, da mais antiga para a mais nova. */
export async function cargasNaUnidade(dados: Leitura): Promise<CargaNaTela[]> {
  const [cargas, limites] = await Promise.all([dados.listar("cargas"), lerLimites(dados)]);
  return cargas
    .filter(naUnidade)
    .sort((a, b) => a.numero - b.numero)
    .map((carga) => ({ carga, espera: esperaAtual(carga, limites) }));
}

export const em = (itens: CargaNaTela[], ...status: StatusCarga[]) =>
  itens.filter((i) => status.includes(i.carga.status));

export type FiltroCargas = { busca?: string; status?: string; de?: string; ate?: string; pagina?: number };

const POR_PAGINA = 30;

export async function consultarCargas(dados: Leitura, filtro: FiltroCargas) {
  const busca = simplificar(filtro.busca ?? "");
  const placa = busca.replace(/[^a-z0-9]/g, "");
  const encontradas = (await dados.listar("cargas"))
    .filter((c) => {
      const dia = diaDaUnidade(new Date(c.marcos.entrada));
      const achou =
        !busca ||
        (placa && c.placa.toLowerCase().includes(placa)) ||
        String(c.numero) === busca ||
        [c.ticket, c.motorista, c.transportadora].some((t) => t && simplificar(t).includes(busca));
      return (
        achou &&
        (!filtro.status || c.status === filtro.status) &&
        (!filtro.de || dia >= filtro.de) &&
        (!filtro.ate || dia <= filtro.ate)
      );
    })
    .sort((a, b) => b.numero - a.numero);
  const paginas = Math.max(1, Math.ceil(encontradas.length / POR_PAGINA));
  const pagina = Math.min(Math.max(1, filtro.pagina ?? 1), paginas);
  return {
    cargas: encontradas.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA),
    total: encontradas.length,
    pagina,
    paginas,
  };
}
