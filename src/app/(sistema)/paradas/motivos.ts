import { listarCadastro } from "@/lib/cadastros/servico";
import type { Leitura } from "@/lib/dados/tipos";

/** Motivos no formato das listas de escolha. Os inativos só servem para filtrar o histórico. */
export async function listarMotivos(dados: Leitura) {
  const todos = (await listarCadastro(dados, "paradas")).map((m) => ({ valor: m.id, rotulo: m.nome, ativo: m.ativo }));
  return { todos, ativos: todos.filter((m) => m.ativo) };
}
