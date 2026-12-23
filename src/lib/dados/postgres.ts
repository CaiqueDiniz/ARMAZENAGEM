import type { Sql, TransactionSql } from "postgres";
import { emTransacao, repetirSeCaiu, tentativasNoBanco } from "./banco-apoio";
import { congelar, leituraDe, NOMES, novaFila, semMudancas, separar, transacaoEm, type Mudancas } from "./memoria";
import { criarCopias, type Deposito } from "./copias";
import { deLinha, paraLinha, TABELAS } from "./tabelas";
import type { Armazenamento, Copias, Dados, NomeColecao, Registro } from "./tipos";

const LINHAS_POR_COMANDO = 1000;
/** A mesma dos gatilhos em supabase/migrations. */
const TRAVA = 20261223;

type Opcoes = {
  /** Por quanto tempo uma consulta confia na última conferência. Uma gravação sempre confere antes. */
  validadeMs?: number;
  emSegundoPlano?: (tarefa: Promise<unknown>) => void;
};
type Estado = { numero: number; dados: Dados };
type Controle = { tabela: string; numero: number; recarga: number };

const HISTORICOS: NomeColecao[] = ["auditoria", "eventosCarga"];
const maiorNumero = (controle: Controle[]) => Math.max(...controle.map((c) => c.numero));

/**
 * Guarda os dados em um banco Postgres. As consultas são respondidas da memória, que só busca no banco as linhas que
 * mudaram; as regras rodam na memória e a gravação vai inteira em uma transação do banco. Assim o banco pode estar
 * longe sem deixar as telas lentas, e mais de um processo do sistema pode usar o mesmo banco.
 */
export function criarArmazenamentoEmPostgres(
  sql: Sql<{ numero: number }>,
  dadosIniciais: () => Dados,
  deposito: Deposito,
  { validadeMs = 1000, emSegundoPlano }: Opcoes = {},
): Armazenamento & { copias: Copias } {
  const emFila = novaFila();
  let estado: Estado | null = null;
  let conferidoEm = 0;
  let conferindo: Promise<void> | null = null;

  /** Uma leitura lenta pode terminar depois de uma gravação mais nova: vale a maior. */
  function guardar(novo: Estado, quando: number) {
    if (!estado || novo.numero >= estado.numero) estado = novo;
    conferidoEm = Math.max(conferidoEm, quando);
  }

  async function lerControle(con: Sql | TransactionSql): Promise<Controle[]> {
    const linhas = await con<Controle[]>`select tabela, numero, recarga from public.controle_versao`.catch((erro) => {
      if ((erro as { code?: string }).code !== "42P01") throw erro;
      throw new Error("O banco ainda não tem as tabelas do sistema. Rode: npm run banco:migrar");
    });
    return linhas.map((c) => ({ ...c, numero: Number(c.numero), recarga: Number(c.recarga) }));
  }

  /** Atualiza a memória lendo só o que mudou desde a última vez. */
  async function sincronizar(con: TransactionSql, base: Estado | null, controle: Controle[]): Promise<Estado> {
    const porTabela = new Map(controle.map((c) => [c.tabela, c]));
    const listas = await Promise.all(
      NOMES.map(async (colecao): Promise<[NomeColecao, Registro[]]> => {
        const { tabela } = TABELAS[colecao];
        const c = porTabela.get(tabela);
        if (!c) throw new Error(`Falta a tabela ${tabela} no controle de versão do banco.`);
        const atuais = base?.dados[colecao] as Registro[] | undefined;
        if (base && atuais && c.numero <= base.numero) return [colecao, atuais];

        const desde = base && c.recarga <= base.numero ? base.numero : -1;
        const linhas = await con`select * from public.${con(tabela)} where revisao > ${desde} order by posicao`;
        const lidos = linhas.map((l) => congelar(deLinha(colecao, l) as Registro));
        if (desde < 0 || !atuais) return [colecao, lidos];

        const novos = new Map(lidos.map((r) => [r.id, r]));
        const lista = atuais.map((r) => {
          const novo = novos.get(r.id);
          novos.delete(r.id);
          return novo ?? r;
        });
        return [colecao, [...lista, ...novos.values()]];
      }),
    );
    return { numero: maiorNumero(controle), dados: Object.fromEntries(listas) as unknown as Dados };
  }

  /** Entra na fila de gravação do banco e devolve os dados do momento. */
  async function comecarGravacao(tx: TransactionSql): Promise<Estado> {
    await tx`select pg_advisory_xact_lock(${TRAVA})`;
    return sincronizar(tx, estado, await lerControle(tx));
  }

  async function gravar(tx: TransactionSql, dados: Dados, mudancas: Mudancas) {
    const comandos: Promise<unknown>[] = [];
    for (const [colecao, ids] of mudancas.remover) {
      if (ids.size) comandos.push(tx`delete from public.${tx(TABELAS[colecao].tabela)} where id = any(${[...ids]})`);
    }
    for (const colecao of NOMES) {
      const ids = mudancas.gravar.get(colecao);
      if (!ids?.size) continue;
      const { tabela, colunas } = TABELAS[colecao];
      const nomes = colunas.map(([, coluna]) => coluna);
      const linhas = (dados[colecao] as Registro[]).filter((r) => ids.has(r.id)).map((r) => paraLinha(colecao, r));
      const trocar = nomes.filter((n) => n !== "id").map((n) => `"${n}" = excluded."${n}"`).join(", ");
      const conflito = HISTORICOS.includes(colecao) ? tx`` : tx`on conflict (id) do update set ${tx.unsafe(trocar)}`;
      for (let i = 0; i < linhas.length; i += LINHAS_POR_COMANDO) {
        const parte = tx.json(linhas.slice(i, i + LINHAS_POR_COMANDO) as Parameters<typeof tx.json>[0]);
        comandos.push(tx`
          insert into public.${tx(tabela)} (${tx(nomes)})
          select ${tx(nomes)}
          from jsonb_populate_recordset(null::public.${tx(tabela)}, ${parte}::jsonb) with ordinality
          order by ordinality
          ${conflito}`);
      }
    }
    await Promise.all(comandos);
    return comandos.length > 0;
  }

  /** Uma transação completa: trava, atualiza a memória, roda as regras e grava. */
  async function transacao<T>(executar: (tx: ReturnType<typeof transacaoEm>) => Promise<T>): Promise<T> {
    const quando = Date.now();
    const { resultado, novo, mudou } = await emTransacao(sql, async (tx) => {
      const base = await comecarGravacao(tx);
      const dados = separar(base.dados);
      const mudancas = semMudancas();
      const resultado = await executar(transacaoEm(dados, mudancas));
      const mudou = await gravar(tx, dados, mudancas);
      return { resultado, mudou, novo: mudou ? { numero: maiorNumero(await lerControle(tx)), dados } : base };
    });
    guardar(novo, quando);
    if (mudou) copiarSeForHora(novo.dados);
    return resultado;
  }

  /** Troca tudo o que está no banco por estes dados. */
  async function trocarTudo(dados: Dados, depois?: (tx: ReturnType<typeof transacaoEm>) => Promise<void>, soVazio = false) {
    const quando = Date.now();
    const novo = await emTransacao(sql, async (tx) => {
      const base = await comecarGravacao(tx);
      if (soVazio && base.numero > 0) return base;
      const novos = separar(dados);
      await depois?.(transacaoEm(novos));
      const mudancas = semMudancas();
      for (const c of NOMES) mudancas.gravar.set(c, new Set(novos[c].map((r) => r.id)));
      if (base.numero > 0) {
        await tx`select set_config('graos.restaurando', 'sim', true)`;
        for (const c of [...NOMES].reverse()) await tx`delete from public.${tx(TABELAS[c].tabela)}`;
      }
      await gravar(tx, novos, mudancas);
      return { numero: maiorNumero(await lerControle(tx)), dados: novos };
    });
    guardar(novo, quando);
  }

  async function conferir() {
    const quando = Date.now();
    const numero = maiorNumero(await repetirSeCaiu(() => lerControle(sql)));
    // Nada foi gravado ainda: é o primeiro uso deste banco.
    if (numero === 0) return trocarTudo(dadosIniciais(), undefined, true);
    if (estado?.numero === numero) return void (conferidoEm = Math.max(conferidoEm, quando));
    const novo = await emTransacao(
      sql,
      async (tx) => sincronizar(tx, estado, await lerControle(tx)),
      "isolation level repeatable read read only",
    );
    guardar(novo, quando);
  }

  async function atual(): Promise<Estado> {
    if (!estado || Date.now() - conferidoEm >= validadeMs || Date.now() < conferidoEm) {
      await (conferindo ??= conferir().finally(() => (conferindo = null)));
    }
    return estado!;
  }

  const { copias, copiarSeForHora } = criarCopias({
    deposito,
    emFila,
    emSegundoPlano,
    carregar: async () => (await atual()).dados,
    trocarTudo: (dados, depois) => trocarTudo(dados, depois),
  });

  return {
    ...leituraDe(async () => (await atual()).dados),
    transacao: (executar) =>
      emFila(async () => {
        if (!estado) await atual();
        return transacao(executar);
      }),
    versao: async () => String((await atual()).numero),
    tentativas: tentativasNoBanco(sql),
    copias,
  };
}
