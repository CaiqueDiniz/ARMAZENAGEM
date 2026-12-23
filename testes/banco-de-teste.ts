import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import { conectar } from "@/lib/dados/conexao";
import { dadosIniciais } from "@/lib/dados/iniciais";
import { depositoNoBanco } from "@/lib/dados/banco-apoio";
import { depositoEmPasta } from "@/lib/dados/pasta-copias";
import { criarArmazenamentoEmPostgres } from "@/lib/dados/postgres";
import { aplicarMigracoes } from "../scripts/migracoes.mjs";

/** Um Postgres de verdade, na memória, com os papéis que o Supabase cria. */
export async function novoBanco() {
  const db = await PGlite.create();
  await db.exec("create role anon; create role authenticated;");
  const servidor = new PGLiteSocketServer({ db, host: "127.0.0.1", port: 0, maxConnections: 100 });
  await servidor.start();
  const endereco = `postgres://postgres:postgres@${servidor.getServerConn()}/postgres`;
  const conexoes = [conectar(endereco)];
  await aplicarMigracoes(conexoes[0]);
  const pasta = join(mkdtempSync(join(tmpdir(), "graos-")), "copias");
  return {
    db,
    endereco,
    sql: conexoes[0],
    /** Cada chamada é como outro processo do sistema ligado no mesmo banco. */
    abrir(iniciais = dadosIniciais, noBanco = false) {
      const sql = conectar(endereco);
      conexoes.push(sql);
      return criarArmazenamentoEmPostgres(sql, iniciais, noBanco ? depositoNoBanco(sql) : depositoEmPasta(pasta));
    },
    async fechar() {
      await Promise.all(conexoes.map((c) => c.end({ timeout: 2 })));
      await servidor.stop();
      await db.close();
    },
  };
}
