import { existsSync, readFileSync } from "node:fs";
import { connect, createServer, type AddressInfo, type Socket } from "node:net";
import { afterAll, beforeAll, expect, test } from "vitest";
import { entrar } from "@/lib/acesso/sessoes";
import { fazerCopia, restaurarCopia } from "@/lib/copias";
import { depositoNoBanco } from "@/lib/dados/banco-apoio";
import { conectar } from "@/lib/dados/conexao";
import { dadosIniciais } from "@/lib/dados/iniciais";
import { lerConteudo, NOMES } from "@/lib/dados/memoria";
import { criarArmazenamentoEmPostgres } from "@/lib/dados/postgres";
import { TABELAS } from "@/lib/dados/tabelas";
import type { Dados } from "@/lib/dados/tipos";
import { criarPrimeiroAdministrador } from "@/lib/usuarios/servico";
import { autor, inserirCarga } from "./apoio";
import { novoBanco } from "./banco-de-teste";

let banco: Awaited<ReturnType<typeof novoBanco>>;
beforeAll(async () => {
  banco = await novoBanco();
});
afterAll(() => banco.fechar());

const senha = "senha-de-teste-123";
const espera = () => new Promise((r) => setTimeout(r, 1100));
const entrada = { marcos: { entrada: "2026-03-02T12:00:00.123Z", saida: "2026-03-02T14:00:00.000Z" } };

test("guarda, reabre igual, acompanha outro processo e desfaz o que deu errado", async () => {
  const a = banco.abrir();
  const b = banco.abrir();
  expect((await a.listar("produtos")).map((p) => p.nome)).toEqual(["Soja", "Milho"]);
  await criarPrimeiroAdministrador(a, { nome: "Ana Teste", login: "ana", senha, confirmacao: senha });
  expect(await b.listar("usuarios")).toHaveLength(1);

  const carga = await inserirCarga(a, {
    ...entrada,
    classificacao: { por: "Bia", observacao: null, itens: [{ nome: "Umidade", unidade: "%", limite: 14, valor: 13.5, foraDoPadrao: false }] },
    destinos: [{ siloId: "s", siloNome: "Silo 1", percentual: 62.5 }],
  });
  await a.transacao((tx) => tx.atualizar("cargas", carga.id, { status: "recusada", motivo: "Fora do padrão" }));
  const versao = await a.versao();
  await expect(
    a.transacao(async (tx) => {
      await tx.atualizar("cargas", carga.id, { placa: "ZZZ9Z99" });
      throw new Error("falhou");
    }),
  ).rejects.toThrow("falhou");
  expect(await a.versao()).toBe(versao);

  await espera();
  const c = banco.abrir();
  for (const nome of NOMES) {
    expect(await c.listar(nome), nome).toEqual(await a.listar(nome));
    expect(await b.listar(nome), nome).toEqual(await a.listar(nome));
  }
  expect(await c.buscar("cargas", carga.id)).toMatchObject({ ...entrada, placa: "ABC1D23", motivo: "Fora do padrão" });
});

test("gravações ao mesmo tempo em dois processos não se perdem", async () => {
  const [a, b] = [banco.abrir(), banco.abrir()];
  const antes = (await a.listar("cargas")).length;
  await Promise.all(Array.from({ length: 12 }, (_, i) => inserirCarga(i % 2 ? a : b, entrada)));
  await espera();
  const numeros = (await a.listar("cargas")).map((c) => c.numero);
  expect(numeros).toEqual(Array.from({ length: antes + 12 }, (_, i) => i + 1));
  expect(await b.listar("cargas")).toEqual(await a.listar("cargas"));
});

test("mudança feita direto no banco aparece no sistema, inclusive exclusão", async () => {
  const a = banco.abrir();
  await a.transacao((tx) => tx.inserir("produtos", { nome: "Sorgo", codigo: null, ativo: true }));
  await banco.sql`update public.produtos set nome = 'Trigo' where nome = 'Sorgo'`;
  await espera();
  expect((await a.listar("produtos")).map((p) => p.nome)).toEqual(["Soja", "Milho", "Trigo"]);
  await banco.sql`delete from public.produtos where nome = 'Trigo'`;
  await espera();
  expect((await a.listar("produtos")).map((p) => p.nome)).toEqual(["Soja", "Milho"]);
});

test("o histórico não pode ser alterado nem apagado, e a API pública não vê nada", async () => {
  await expect(banco.sql`update public.auditoria set usuario_nome = 'Outro'`).rejects.toThrow("só aceita inclusão");
  await expect(banco.sql`delete from public.eventos_carga`).rejects.toThrow("só aceita inclusão");
  await expect(banco.sql`truncate public.auditoria`).rejects.toThrow("só aceita inclusão");
  const tabelas = await banco.sql`
    select relname, relrowsecurity,
      has_table_privilege('anon', oid, 'select, insert, update, delete') as anon,
      has_table_privilege('authenticated', oid, 'select, insert, update, delete') as autenticado
    from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r'`;
  expect(tabelas).toHaveLength(NOMES.length + 3);
  for (const t of tabelas) expect(t, t.relname).toMatchObject({ relrowsecurity: true, anon: false, autenticado: false });
});

test("todas as colunas das tabelas são usadas pelo sistema", async () => {
  const colunas = await banco.sql<{ table_name: string; column_name: string }[]>`
    select table_name, column_name from information_schema.columns where table_schema = 'public'
      and table_name not in ('controle_versao', 'copias_seguranca', 'tentativas_login')`;
  const sobrando = ["posicao", "revisao", "peso_liquido"];
  const noBanco = colunas.filter((c) => !sobrando.includes(c.column_name)).map((c) => `${c.table_name}.${c.column_name}`);
  const noSistema = Object.values(TABELAS).flatMap((t) => t.colunas.map(([, c]) => `${t.tabela}.${c}`));
  expect(noBanco.sort()).toEqual(noSistema.sort());
});

test.each([["na pasta", false], ["no banco", true]])("faz e restaura cópia guardada %s", async (_, noBanco) => {
  const a = banco.abrir(dadosIniciais, noBanco);
  const antes = await a.listar("cargas");
  expect((await fazerCopia(a, a.copias, autor)).ok).toBe(true);
  await inserirCarga(a, entrada);
  // Outro processo enxerga a mesma cópia.
  const copias = noBanco ? banco.abrir(dadosIniciais, true).copias : a.copias;
  const copia = (await copias.listar()).find((c) => c.origem === "manual")!;
  expect(copia.tamanho).toBe(Buffer.byteLength((await copias.ler(copia.nome))!));
  expect(await restaurarCopia(copias, autor, copia.nome, "restaurar")).toMatchObject({ ok: true });
  const b = banco.abrir();
  expect(await b.listar("cargas")).toEqual(antes);
  expect(await b.listar("sessoes")).toEqual([]);
  expect((await b.listar("auditoria")).at(-1)).toMatchObject({ acao: "restaurou" });
});

test("no banco, guarda só as 30 cópias automáticas mais novas e nunca apaga as manuais", async () => {
  await banco.sql`delete from public.copias_seguranca`;
  await banco.sql`
    insert into public.copias_seguranca (nome, tamanho, conteudo)
    select '2025-01-01T00-00-' || lpad(n::text, 2, '0') || '-000Z-automatica.json', 1, ''::bytea from generate_series(0, 40) n
    union all select '2024-01-01T00-00-00-000Z-manual.json', 1, ''::bytea`;
  const a = banco.abrir(dadosIniciais, true);
  await inserirCarga(a, entrada);
  const lista = await a.copias.listar();
  expect(a.copias.falha()).toBeNull();
  expect(lista.filter((c) => c.origem === "automatica")).toHaveLength(30);
  expect(lista[0].tamanho).toBeGreaterThan(1000);
  expect(lista.at(-1)?.nome).toBe("2024-01-01T00-00-00-000Z-manual.json");
});

test("senhas erradas contam juntas em todos os processos e o bloqueio vence", async () => {
  const [a, b] = [banco.abrir(), banco.abrir()];
  for (let i = 0; i < 5; i++) expect((await entrar(i % 2 ? a : b, "ana", "senha-errada-123")).ok).toBe(false);
  expect(await entrar(b, "ana", senha)).toMatchObject({ mensagem: expect.stringContaining("Aguarde") });
  expect(JSON.stringify(await banco.sql`select chave from public.tentativas_login`)).not.toContain("ana");
  await banco.sql`update public.tentativas_login set ate = now()`;
  expect((await entrar(a, "ana", senha)).ok).toBe(true);
  expect(await banco.sql`select 1 from public.tentativas_login`).toHaveLength(0);
});

test("conexão derrubada enquanto estava parada não gera erro nem gravação repetida", async () => {
  const destino = new URL(banco.endereco);
  const portaDoBanco = Number(destino.port);
  const abertos = new Set<Socket>();
  const meio = createServer((cliente) => {
    const servidor = connect(portaDoBanco, destino.hostname);
    for (const s of [cliente, servidor]) {
      abertos.add(s);
      s.on("error", () => {}).on("close", () => abertos.delete(s));
    }
    cliente.pipe(servidor).pipe(cliente);
  });
  await new Promise<void>((r) => meio.listen(0, "127.0.0.1", r));
  destino.port = String((meio.address() as AddressInfo).port);
  const sql = conectar(destino.href);
  try {
    const a = criarArmazenamentoEmPostgres(sql, dadosIniciais, depositoNoBanco(sql), { validadeMs: 0 });
    const antes = (await a.listar("cargas")).length;
    for (let i = 1; i <= 3; i++) {
      for (const s of abertos) s.destroy();
      expect(await a.listar("cargas")).toHaveLength(antes + i - 1);
      for (const s of abertos) s.destroy();
      await inserirCarga(a, entrada);
      expect(await a.listar("cargas")).toHaveLength(antes + i);
    }
  } finally {
    await sql.end({ timeout: 2 });
    meio.close();
  }
});

// Dados reais de uma cópia: SISTEMA_JSON=dados/sistema.json npx vitest run testes/banco.test.ts
const real = process.env.SISTEMA_JSON;
test.skipIf(!real || !existsSync(real))("leva um arquivo existente para o banco vazio", async () => {
  const outro = await novoBanco();
  try {
    const dados = lerConteudo(readFileSync(real!, "utf8"))!;
    await outro.abrir(() => dados).listar("cargas");
    const lido = outro.abrir(dadosIniciais);
    for (const nome of NOMES) {
      const esperado = nome === "limitesAlerta" ? dados[nome].map((l) => ({ ...{ parada: 30 }, ...l })) : dados[nome as keyof Dados];
      expect(await lido.listar(nome), nome).toEqual(esperado);
    }
  } finally {
    await outro.fechar();
  }
});
