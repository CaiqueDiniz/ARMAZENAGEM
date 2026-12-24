import type { CargaNaTela } from "@/componentes/lista-cargas";
import type { Parada, Tombador } from "../dados/tipos";
import { paradaAbertaEm } from "../paradas/consulta";
import { em } from "./consulta";

export type EstadoTombador = "livre" | "ocupado" | "descarregando" | "parado" | "manutencao";

/**
 * O que está acontecendo no tombador, só com o que já está registrado. Manutenção
 * e parada vêm antes da carga, porque uma descarga interrompida continua com o
 * caminhão no equipamento.
 */
export function situacaoDoTombador(tombador: Tombador, cargas: CargaNaTela[], paradas: Parada[]) {
  const dele = cargas.filter((c) => c.carga.tombadorId === tombador.id);
  const parada = paradaAbertaEm(paradas, tombador.id);
  const descarga = em(dele, "em_descarga").at(0);
  const atual = descarga ?? em(dele, "no_tombador").at(0);
  let estado: EstadoTombador = "livre";
  if (tombador.situacao === "manutencao") estado = "manutencao";
  else if (parada) estado = "parado";
  else if (descarga) estado = "descarregando";
  else if (atual) estado = "ocupado";
  return {
    estado,
    parada,
    atual,
    emDescarga: Boolean(descarga),
    aCaminho: em(dele, "convocado", "encaminhado", "no_tombador").filter((c) => c !== atual).length,
  };
}
