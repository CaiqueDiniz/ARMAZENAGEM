import type { Parada, Silo } from "../dados/tipos";
import { paradaAbertaEm } from "./consulta";

export type EstadoSilo = "operando" | "parado" | "manutencao";

/**
 * A situação registrada do local. "Operando" quer dizer liberado para uso, e
 * não que esteja recebendo grãos agora. A manutenção vem antes da parada, como
 * nos tombadores.
 */
export function situacaoDoSilo(silo: Silo, paradas: Parada[]): { estado: EstadoSilo; parada: Parada | undefined } {
  const parada = paradaAbertaEm(paradas, silo.id);
  const estado = silo.situacao === "manutencao" ? "manutencao" : parada ? "parado" : "operando";
  return { estado, parada };
}
