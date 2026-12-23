import { promisify } from "node:util";
import { gunzip, gzip } from "node:zlib";
import type { Sql, TransactionSql } from "postgres";
import type { Deposito } from "./copias";
import type { Tentativas } from "./tipos";

const compactar = promisify(gzip);
const descompactar = promisify(gunzip);

const CONEXAO_CAIU = ["CONNECTION_CLOSED", "CONNECTION_DESTROYED", "ECONNRESET", "EPIPE"];

/** Um processo que ficou parado pode acordar com a conexão já derrubada do outro lado. */
export async function repetirSeCaiu<T>(executar: () => Promise<T>, podeRepetir = () => true): Promise<T> {
  for (let tentativa = 1; ; tentativa++) {
    try {
      return await executar();
    } catch (erro) {
      const caiu = CONEXAO_CAIU.includes((erro as { code?: string }).code ?? "");
      if (!caiu || tentativa === 4 || !podeRepetir()) throw erro;
    }
  }
}

/** Só repete se a transação nem começou: depois disso, não dá para saber se ela foi gravada. */
export function emTransacao<S extends Sql<{ numero: number }>, T>(
  sql: S,
  executar: (tx: TransactionSql<{ numero: number }>) => Promise<T>,
  modo = "",
): Promise<T> {
  let comecou = false;
  return repetirSeCaiu(
    () =>
      sql.begin(modo, (tx) => {
        comecou = true;
        return executar(tx);
      }) as Promise<T>,
    () => !comecou,
  );
}

/** Cópias em uma tabela. Protegem contra erro de uso, mas não contra a perda do próprio banco. */
export function depositoNoBanco(sql: Sql<{ numero: number }>): Deposito {
  return {
    pasta: null,
    // O plano grátis do Supabase tem 500 MB para tudo.
    maximoAutomaticas: 30,
    listar: () =>
      repetirSeCaiu(async () => [
        ...(await sql<{ nome: string; tamanho: number }[]>`select nome, tamanho from public.copias_seguranca`),
      ]),
    async gravar(nome, texto) {
      const conteudo = await compactar(texto);
      await repetirSeCaiu(
        () => sql`
          insert into public.copias_seguranca (nome, tamanho, conteudo)
          values (${nome}, ${Buffer.byteLength(texto)}, ${conteudo}) on conflict (nome) do nothing`,
      );
    },
    async ler(nome) {
      const [copia] = await repetirSeCaiu(
        () => sql<{ conteudo: Buffer }[]>`select conteudo from public.copias_seguranca where nome = ${nome}`,
      );
      return copia ? (await descompactar(copia.conteudo)).toString("utf8") : null;
    },
    async apagar(nome) {
      await repetirSeCaiu(() => sql`delete from public.copias_seguranca where nome = ${nome}`);
    },
  };
}

export function tentativasNoBanco(sql: Sql<{ numero: number }>): Tentativas {
  return {
    async contar(chave, maximo, duracaoMs) {
      await repetirSeCaiu(() => sql`delete from public.tentativas_login where ate <= now()`);
      // Sem linha de volta, o limite já tinha sido atingido.
      const contou = await repetirSeCaiu(
        () => sql`
          insert into public.tentativas_login as t (chave, vezes, ate)
          values (${chave}, 1, now() + ${duracaoMs}::int * interval '1 millisecond')
          on conflict (chave) do update set vezes = t.vezes + 1, ate = excluded.ate where t.vezes < ${maximo}::int
          returning vezes`,
      );
      return contou.length > 0;
    },
    async limpar(chave) {
      await repetirSeCaiu(() => sql`delete from public.tentativas_login where chave = ${chave}`);
    },
  };
}
