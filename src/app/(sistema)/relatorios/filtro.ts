import { lerPeriodo } from "@/lib/parametros";
import { CAMPOS, type FiltroRelatorio } from "@/lib/relatorios/montar";

/** O mesmo endereço de filtros serve para a tela e para o arquivo. */
export function lerFiltro(ler: (nome: string) => string | undefined): FiltroRelatorio {
  return { ...lerPeriodo(ler), ...Object.fromEntries(CAMPOS.map((c) => [c, ler(c)])) };
}
