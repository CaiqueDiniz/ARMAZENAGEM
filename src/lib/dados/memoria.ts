import { randomUUID } from "node:crypto";
import type { Colecoes, Dados, Leitura, NomeColecao, Registro, Tentativas, Transacao } from "./tipos";

// O que o arquivo local e o banco de dados têm em comum: os dados ficam em memória, em registros que não mudam.

export const VERSAO = 1;

export type Conteudo = { versao: number; dados: Dados };

const HISTORICOS: NomeColecao[] = ["auditoria", "eventosCarga"];

/** Coleções criadas depois da primeira versão: não existem em arquivos antigos. */
export const NOVAS = { veiculos: [], cargas: [], eventosCarga: [], paradas: [] } satisfies Partial<Dados>;

/** O que uma transação mudou, para o banco gravar só isso. */
export type Mudancas = { gravar: Map<NomeColecao, Set<string>>; remover: Map<NomeColecao, Set<string>> };

export const semMudancas = (): Mudancas => ({ gravar: new Map(), remover: new Map() });

function marcar(onde: Map<NomeColecao, Set<string>>, colecao: NomeColecao, id: string) {
  if (!onde.has(colecao)) onde.set(colecao, new Set());
  onde.get(colecao)!.add(id);
}

/**
 * Registro guardado não muda: alterar é trocar por outro. Por isso consultas e gravações podem usar os mesmos
 * objetos, sem duplicar tudo a cada vez, e uma alteração direta por engano gera erro em vez de estragar a memória.
 */
export function congelar<T>(valor: T): T {
  if (typeof valor !== "object" || valor === null || Object.isFrozen(valor)) return valor;
  Object.values(valor).forEach(congelar);
  return Object.freeze(valor);
}

/** Congela os registros e devolve listas novas, que podem receber e perder registros. */
export function separar(dados: Dados): Dados {
  return Object.fromEntries(NOMES.map((c) => [c, (dados[c] as Registro[]).map(congelar)])) as unknown as Dados;
}

/** Confere se o texto é mesmo um arquivo de dados completo deste sistema. */
export function lerConteudo(texto: string): Dados | null {
  try {
    const { versao, dados } = JSON.parse(texto) as Conteudo;
    if (versao !== VERSAO) return null;
    const completos = { ...structuredClone(NOVAS), ...dados };
    return NOMES.every((c) => Array.isArray(completos[c])) ? separar(completos) : null;
  } catch {
    return null;
  }
}

const COLECOES: Record<NomeColecao, true> = {
  usuarios: true,
  sessoes: true,
  produtos: true,
  itensClassificacao: true,
  tombadores: true,
  silos: true,
  motivosParada: true,
  itensChecklist: true,
  turnos: true,
  limitesAlerta: true,
  veiculos: true,
  cargas: true,
  eventosCarga: true,
  paradas: true,
  auditoria: true,
};

export const NOMES = Object.keys(COLECOES) as NomeColecao[];

export function leituraDe(dados: () => Promise<Dados>): Leitura {
  return {
    async listar(colecao) {
      return (await dados())[colecao].slice() as Colecoes[typeof colecao][];
    },
    async buscar(colecao, id) {
      const lista = (await dados())[colecao] as Colecoes[typeof colecao][];
      return lista.find((r) => r.id === id) ?? null;
    },
  };
}

export function transacaoEm(dados: Dados, mudancas = semMudancas()): Transacao {
  const posicao = (colecao: NomeColecao, id: string) => {
    if (HISTORICOS.includes(colecao)) throw new Error(`O histórico ${colecao} não pode ser alterado.`);
    const i = dados[colecao].findIndex((r) => r.id === id);
    if (i < 0) throw new Error(`Registro ${id} não existe em ${colecao}.`);
    return i;
  };

  return {
    ...leituraDe(async () => dados),
    async inserir(colecao, registro) {
      const agora = new Date().toISOString();
      const novo = { id: randomUUID(), ...registro, criadoEm: agora, atualizadoEm: agora };
      const lista = dados[colecao] as Registro[];
      if (lista.some((r) => r.id === novo.id)) throw new Error(`Id repetido em ${colecao}.`);
      lista.push(congelar(structuredClone(novo)));
      marcar(mudancas.gravar, colecao, novo.id);
      return novo as unknown as Colecoes[typeof colecao];
    },
    async atualizar(colecao, id, campos) {
      const i = posicao(colecao, id);
      const lista = dados[colecao] as Registro[];
      const novo = { ...lista[i], ...campos, id, atualizadoEm: new Date().toISOString() };
      lista[i] = congelar(structuredClone(novo));
      marcar(mudancas.gravar, colecao, id);
      return novo as unknown as Colecoes[typeof colecao];
    },
    async remover(colecao, id) {
      dados[colecao].splice(posicao(colecao, id), 1);
      mudancas.gravar.get(colecao)?.delete(id);
      marcar(mudancas.remover, colecao, id);
    },
  };
}

/** As tarefas rodam uma de cada vez, na ordem em que chegaram. */
export function novaFila() {
  let fila: Promise<unknown> = Promise.resolve();
  return <T>(tarefa: () => Promise<T>): Promise<T> => {
    const resultado = fila.then(tarefa);
    fila = resultado.catch(() => {});
    return resultado;
  };
}

/** Serve para um processo só: reiniciar o sistema zera a contagem. */
export function tentativasEmMemoria(): Tentativas {
  const contagem = new Map<string, { vezes: number; ate: number }>();
  return {
    async contar(chave, maximo, duracaoMs) {
      const agora = Date.now();
      for (const [c, t] of contagem) if (t.ate <= agora) contagem.delete(c);
      const vezes = contagem.get(chave)?.vezes ?? 0;
      if (vezes >= maximo) return false;
      contagem.set(chave, { vezes: vezes + 1, ate: agora + duracaoMs });
      return true;
    },
    async limpar(chave) {
      contagem.delete(chave);
    },
  };
}
