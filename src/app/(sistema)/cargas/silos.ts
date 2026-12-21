import type { Carga, Silo } from "@/lib/dados/tipos";

/** Silos que podem receber a carga agora. */
export const silosPara = (carga: Pick<Carga, "produtoId">, silos: Silo[]) =>
  silos
    .filter((s) => s.ativo && s.situacao === "operando" && (!s.produtoId || s.produtoId === carga.produtoId))
    .map(({ id, nome }) => ({ id, nome }));
