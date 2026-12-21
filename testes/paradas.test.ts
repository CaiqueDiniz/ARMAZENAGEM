import { readFileSync, writeFileSync } from "node:fs";
import { beforeEach, expect, test } from "vitest";
import { ehSoPainel } from "@/lib/acesso/permissoes";
import { abrirSessao, usuarioDaSessao } from "@/lib/acesso/sessoes";
import { calcularAlertas } from "@/lib/alertas";
import { consultar } from "@/lib/auditoria";
import { lerLimites } from "@/lib/cadastros/alertas";
import { iniciarDescarga } from "@/lib/cargas/servico";
import { criarArmazenamentoEmArquivo } from "@/lib/dados/arquivo";
import { dadosIniciais } from "@/lib/dados/iniciais";
import type { Armazenamento, Carga, Marcos, Parada } from "@/lib/dados/tipos";
import { diaDaUnidade, lerDataHora, paraCampoDataHora } from "@/lib/datas";
import { consultarParadas, minutosInterrompidos } from "@/lib/paradas/consulta";
import { corrigirParada, encerrarParada, registrarParada } from "@/lib/paradas/servico";
import { salvarUsuario } from "@/lib/usuarios/servico";
import { autor, novoArmazenamento } from "./apoio";

let dados: Armazenamento;
let t1: string;
let silo: string;
let motivo: (nome: string) => string;

const MIN = 60000;
const haMinutos = (n: number) => new Date(Date.now() - n * MIN);
const campo = (n: number) => paraCampoDataHora(haMinutos(n));

beforeEach(async () => {
  dados = novoArmazenamento().dados;
  t1 = (await dados.listar("tombadores"))[0].id;
  silo = (await dados.listar("silos"))[0].id;
  const motivos = await dados.listar("motivosParada");
  motivo = (nome) => motivos.find((m) => m.nome.startsWith(nome))!.id;
});

const parar = (extra: Record<string, string> = {}) =>
  registrarParada(dados, autor, { local: `tombador:${t1}`, motivoId: motivo("Falha"), ...extra });

async function novaCarga(status: Carga["status"], marcos: Partial<Marcos>, extra: Partial<Carga> = {}) {
  const [produto] = await dados.listar("produtos");
  return dados.transacao((tx) =>
    tx.inserir("cargas", {
      numero: 1,
      ticket: null,
      placa: "ABC1D23",
      transportadora: null,
      motorista: null,
      produtoId: produto.id,
      produtoNome: produto.nome,
      pesoBruto: null,
      tara: null,
      status,
      motivo: null,
      marcos: { entrada: haMinutos(100).toISOString(), ...marcos },
      classificacao: null,
      ordemPatio: null,
      tombadorId: t1,
      tombadorNome: "Tombador 1",
      checklists: [],
      destinos: [],
      ocorrencias: [],
      ...extra,
    }),
  );
}

test("horário do campo é o da unidade, ida e volta", () => {
  expect(lerDataHora("2026-03-10T14:30")?.toISOString()).toBe("2026-03-10T17:30:00.000Z");
  expect(paraCampoDataHora(new Date("2026-03-10T17:30:00Z"))).toBe("2026-03-10T14:30");
  expect(lerDataHora("2026-02-31T10:00")).toBeNull();
  expect(lerDataHora("ontem")).toBeNull();
});

test("abre, não duplica e encerra", async () => {
  expect((await parar()).ok).toBe(true);
  expect(await parar()).toMatchObject({ ok: false, mensagem: expect.stringContaining("já tem uma parada") });
  const [p] = await dados.listar("paradas");
  expect(p).toMatchObject({ motivoNome: "Falha ou quebra de equipamento", natureza: "nao_programada", fim: null });
  expect((await encerrarParada(dados, autor, p.id, { observacao: "Trocado o cabo" })).ok).toBe(true);
  expect((await encerrarParada(dados, autor, p.id, {})).ok).toBe(false);
  expect((await dados.listar("paradas"))[0]).toMatchObject({ encerradaPor: autor.nome, observacao: "Trocado o cabo" });
  // Outra logo em seguida, no mesmo minuto, é uma parada nova.
  expect((await parar()).ok).toBe(true);
});

test("valida local, motivo e horários", async () => {
  const r = await registrarParada(dados, autor, { inicio: campo(-60), fim: "x" });
  expect(r).toMatchObject({ ok: false, erros: { local: expect.any(String), motivoId: expect.any(String), inicio: expect.any(String), fim: expect.any(String) } });
  expect(await parar({ inicio: campo(10), fim: campo(30) })).toMatchObject({ ok: false, erros: { fim: expect.any(String) } });
  expect(await parar({ fim: campo(5) })).toMatchObject({ ok: false, erros: { fim: expect.any(String) } });
});

test("parada lançada depois não pode cruzar outra do mesmo local", async () => {
  expect((await parar({ inicio: campo(60), fim: campo(40) })).ok).toBe(true);
  expect((await parar({ inicio: campo(50), fim: campo(30) })).ok).toBe(false);
  expect((await parar({ inicio: campo(40), fim: campo(30) })).ok).toBe(true);
  expect((await parar({ inicio: campo(55), fim: campo(45), local: `silo:${silo}` })).ok).toBe(true);
});

test("liga a parada à descarga em andamento e anota na trajetória", async () => {
  const carga = await novaCarga("em_descarga", { inicioDescarga: haMinutos(20).toISOString() });
  await parar();
  const [p] = await dados.listar("paradas");
  expect(p).toMatchObject({ cargaId: carga.id, cargaPlaca: "ABC1D23" });
  await encerrarParada(dados, autor, p.id, {});
  expect((await dados.listar("eventosCarga")).map((e) => e.titulo)).toEqual([
    "Tombador 1 parou durante a descarga",
    "Fim da parada de Tombador 1",
  ]);
});

test("tombador parado não inicia descarga", async () => {
  const chegada = haMinutos(5).toISOString();
  const carga = await novaCarga(
    "no_tombador",
    { chegadaTombador: chegada },
    { checklists: [{ em: haMinutos(2).toISOString(), por: "x", tombador: "Tombador 1", aprovado: true, respostas: [] }] },
  );
  await parar();
  expect(await iniciarDescarga(dados, autor, carga.id)).toMatchObject({ ok: false, mensagem: expect.stringContaining("parado") });
  await encerrarParada(dados, autor, (await dados.listar("paradas"))[0].id, {});
  expect((await iniciarDescarga(dados, autor, carga.id)).ok).toBe(true);
});

test("tempo interrompido soma sem repetir e corta no início e no fim da descarga", () => {
  const agora = Date.parse("2026-01-01T12:00:00Z");
  const h = (hora: string) => `2026-01-01T${hora}:00.000Z`;
  const parada = (inicio: string, fim: string | null, id = "t1", tipo = "tombador") =>
    ({ inicio: h(inicio), fim: fim && h(fim), local: { tipo, id, nome: "" } }) as Parada;
  const paradas = [
    parada("09:50", "10:10"),
    parada("10:20", "10:40"),
    parada("10:30", "10:50", "unidade", "setor"),
    parada("10:00", "11:00", "t2"),
    parada("10:55", null),
  ];
  const carga = (fim?: string) => ({ tombadorId: "t1", marcos: { entrada: h("09:00"), inicioDescarga: h("10:00"), fimDescarga: fim && h(fim) } });
  expect(minutosInterrompidos(carga("11:00"), paradas, agora)).toBe(45);
  expect(minutosInterrompidos(carga(), paradas, agora)).toBe(105);
});

test("indicadores por motivo e local contam só o período", async () => {
  const inserir = (inicio: string, fim: string, nome: string, natureza: Parada["natureza"]) =>
    dados.transacao((tx) =>
      tx.inserir("paradas", {
        motivoId: nome, motivoNome: nome, natureza, local: { tipo: "tombador", id: t1, nome: "Tombador 1" },
        cargaId: null, cargaPlaca: null, inicio, fim, observacao: null, abertaPor: "x", encerradaPor: "x",
      }),
    );
  // 23:30 do dia 1 até 00:30 do dia 2, no horário da unidade.
  await inserir("2026-01-02T02:30:00.000Z", "2026-01-02T03:30:00.000Z", "Quebra", "nao_programada");
  await inserir("2026-01-02T15:00:00.000Z", "2026-01-02T15:20:00.000Z", "Limpeza", "programada");
  const r = await consultarParadas(dados, { de: "2026-01-02", ate: "2026-01-02" });
  expect(r.porMotivo).toEqual([{ nome: "Quebra", vezes: 1, minutos: 30 }, { nome: "Limpeza", vezes: 1, minutos: 20 }]);
  expect(r).toMatchObject({ minutos: 50, minutosNaoProgramados: 30, porLocal: [{ nome: "Tombador 1", vezes: 2, minutos: 50 }] });
  expect((await consultarParadas(dados, { de: "2026-01-03", ate: "2026-01-04" })).paradas).toEqual([]);
});

test("correção exige justificativa e fica na auditoria", async () => {
  await parar({ inicio: campo(60), fim: campo(40) });
  const [p] = await dados.listar("paradas");
  const nova = { motivoId: motivo("Limpeza"), inicio: campo(60), fim: campo(30) };
  expect(await corrigirParada(dados, autor, p.id, nova)).toMatchObject({ ok: false, erros: { justificativa: expect.any(String) } });
  expect((await corrigirParada(dados, autor, p.id, { ...nova, justificativa: "Motivo errado" })).ok).toBe(true);
  expect((await dados.listar("paradas"))[0]).toMatchObject({ natureza: "programada", inicio: p.inicio });
  expect((await consultar(dados, {})).entradas[0].mudancas.map((m) => m.campo)).toEqual(["Motivo", "Fim", "Justificativa"]);
});

test("alertas: um por caminhão, parada só se não programada", async () => {
  await novaCarga("patio", { entradaPatio: haMinutos(130).toISOString(), entrada: haMinutos(500).toISOString() });
  await novaCarga("retida", { entrada: haMinutos(400).toISOString() }, { placa: "DEF1234" });
  await novaCarga("patio", { entradaPatio: haMinutos(119).toISOString() }, { placa: "GHI1234" });
  await parar({ inicio: campo(45) });
  await parar({ inicio: campo(45), local: `silo:${silo}`, motivoId: motivo("Manutenção") });
  const situacao = {
    cargas: await dados.listar("cargas"),
    paradas: await dados.listar("paradas"),
    limites: await lerLimites(dados),
  };
  expect(calcularAlertas(situacao).map((a) => a.texto)).toEqual([
    "DEF-1234 está há tempo demais na unidade",
    "Parada longa: Tombador 1",
    "ABC1D23 espera demais no pátio",
  ]);
});

test("arquivo da fase 2 ganha o limite de parada", async () => {
  const { caminho, dados: antigo } = novoArmazenamento();
  await antigo.listar("produtos");
  const conteudo = JSON.parse(readFileSync(caminho, "utf8"));
  delete conteudo.dados.paradas;
  delete conteudo.dados.limitesAlerta[0].parada;
  writeFileSync(caminho, JSON.stringify(conteudo));
  dados = criarArmazenamentoEmArquivo(caminho, dadosIniciais);
  expect((await lerLimites(dados)).parada).toBe(30);
  expect(await dados.listar("paradas")).toEqual([]);
});

test("sessão da TV é longa e cai quando o usuário ganha outro perfil", async () => {
  const usuario = { nome: "Painel do pátio", login: "painel", senha: "painel-123", ativo: true };
  await salvarUsuario(dados, autor, null, { ...usuario, perfis: ["painel"] });
  const [{ id, perfis }] = await dados.listar("usuarios");
  expect(ehSoPainel(perfis)).toBe(true);
  const token = await dados.transacao((tx) => abrirSessao(tx, id));
  const [sessao] = await dados.listar("sessoes");
  expect(Date.parse(sessao.expiraEm) - Date.now()).toBeGreaterThan(80 * 24 * 60 * MIN);
  expect(diaDaUnidade(new Date(sessao.expiraEm))).not.toBe(diaDaUnidade(new Date()));
  await salvarUsuario(dados, autor, id, { ...usuario, perfis: ["painel", "gestor"] });
  expect(await usuarioDaSessao(dados, token)).toBeNull();
});
