import { readdirSync, readFileSync } from "node:fs";

const PASTA = new URL("../supabase/migrations/", import.meta.url);

/** Aplica o que falta, na ordem dos nomes, e anota na mesma tabela que o Supabase usa. Devolve os nomes aplicados. */
export async function aplicarMigracoes(sql) {
  await sql.unsafe(`
    create schema if not exists supabase_migrations;
    create table if not exists supabase_migrations.schema_migrations (version text primary key, statements text[], name text);
  `);
  const feitas = new Set((await sql`select version from supabase_migrations.schema_migrations`).map((m) => m.version));
  const aplicadas = [];
  for (const arquivo of readdirSync(PASTA).filter((n) => n.endsWith(".sql")).sort()) {
    const [, versao, nome] = /^(\d+)_(.+)\.sql$/.exec(arquivo) ?? [];
    if (!versao) throw new Error(`Nome de migration inválido: ${arquivo}`);
    if (feitas.has(versao)) continue;
    const texto = readFileSync(new URL(arquivo, PASTA), "utf8");
    // Cada migration entra inteira ou não entra.
    await sql.begin(async (tx) => {
      await tx.unsafe(texto);
      await tx`insert into supabase_migrations.schema_migrations (version, name, statements)
        values (${versao}, ${nome}, ${[texto]}::text[])`;
    });
    aplicadas.push(arquivo);
  }
  return aplicadas;
}
