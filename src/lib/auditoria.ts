import type { AcaoAuditoria, EntradaAuditoria, Leitura, Mudanca, Transacao } from "./dados/tipos";
import { diaDaUnidade } from "./datas";

export type Autor = { id: string; nome: string };

export async function registrar(
  tx: Transacao,
  autor: Autor,
  evento: {
    acao: AcaoAuditoria;
    entidade: string;
    registroId: string;
    registroNome: string;
    mudancas?: Mudanca[];
  },
) {
  await tx.inserir("auditoria", {
    usuarioId: autor.id,
    usuarioNome: autor.nome,
    ...evento,
    mudancas: evento.mudancas ?? [],
  });
}

/** Compara duas versões já formatadas para leitura e devolve só o que mudou. */
export function comparar(antes: Record<string, string>, depois: Record<string, string>): Mudanca[] {
  return Object.keys(depois)
    .filter((campo) => (antes[campo] ?? "") !== depois[campo])
    .map((campo) => ({ campo, antes: antes[campo] ?? "", depois: depois[campo] }));
}

export type FiltroAuditoria = {
  entidade?: string;
  usuarioId?: string;
  de?: string;
  ate?: string;
  pagina?: number;
};

export const POR_PAGINA = 30;

export async function consultar(dados: Leitura, filtro: FiltroAuditoria) {
  const todas = (await dados.listar("auditoria")).reverse();
  const entidades = [...new Set(todas.map((e) => e.entidade))].sort((a, b) => a.localeCompare(b, "pt-BR"));
  const autores = [...new Map(todas.map((e) => [e.usuarioId, e.usuarioNome])).entries()]
    .map(([id, nome]) => ({ id, nome }))
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));

  const encontradas = todas.filter((e: EntradaAuditoria) => {
    const dia = diaDaUnidade(new Date(e.criadoEm));
    return (
      (!filtro.entidade || e.entidade === filtro.entidade) &&
      (!filtro.usuarioId || e.usuarioId === filtro.usuarioId) &&
      (!filtro.de || dia >= filtro.de) &&
      (!filtro.ate || dia <= filtro.ate)
    );
  });
  const paginas = Math.max(1, Math.ceil(encontradas.length / POR_PAGINA));
  const pagina = Math.min(Math.max(1, filtro.pagina ?? 1), paginas);
  return {
    entradas: encontradas.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA),
    total: encontradas.length,
    pagina,
    paginas,
    entidades,
    autores,
  };
}
