import { readFileSync, writeFileSync } from "node:fs";
import { beforeEach, expect, test } from "vitest";
import { consultar } from "@/lib/auditoria";
import { esperaAtual, pesoLiquido } from "@/lib/cargas/etapas";
import * as s from "@/lib/cargas/servico";
import { criarArmazenamentoEmArquivo } from "@/lib/dados/arquivo";
import { dadosIniciais } from "@/lib/dados/iniciais";
import type { Armazenamento, Carga } from "@/lib/dados/tipos";
import type { Resultado } from "@/lib/resultado";
import { lerPlaca } from "@/lib/texto";
import { autor, novoArmazenamento } from "./apoio";

let dados: Armazenamento;
let soja: string;
let milho: string;

beforeEach(async () => {
  dados = novoArmazenamento().dados;
  [soja, milho] = (await dados.listar("produtos")).map((p) => p.id);
});

const ok = async (r: Promise<Resultado>) => expect(await r).toMatchObject({ ok: true });
const erro = async (r: Promise<Resultado>, campo: string) =>
  expect(await r).toMatchObject({ ok: false, erros: { [campo]: expect.any(String) } });
const recusa = async (r: Promise<Resultado>) => expect((await r).ok).toBe(false);

const carga = async (placa: string): Promise<Carga> =>
  (await dados.listar("cargas")).filter((c) => c.placa === placa).at(-1)!;
const tombador = async (nome: string) => (await dados.listar("tombadores")).find((t) => t.nome === nome)!.id;
const silo = async (nome: string) => (await dados.listar("silos")).find((x) => x.nome === nome)!.id;

async function entrar(placa: string, produtoId = soja, extra: s.Entrada = {}) {
  await ok(s.registrarEntrada(dados, autor, { placa, produtoId, ...extra }));
  return (await carga(placa)).id;
}

async function medidas(produtoId: string, valor = "1") {
  const itens = (await dados.listar("itensClassificacao")).filter((i) => i.produtoId === produtoId);
  return Object.fromEntries(itens.map((i) => [`item-${i.id}`, valor]));
}

async function ateOPatio(placa: string, produtoId = soja) {
  const id = await entrar(placa, produtoId);
  await ok(s.iniciarClassificacao(dados, autor, id));
  await ok(s.concluirClassificacao(dados, autor, id, { ...(await medidas(produtoId)), decisao: "liberar" }));
  return id;
}

async function respostas(valor: string, extra: s.Entrada = {}) {
  const itens = await dados.listar("itensChecklist");
  return { ...Object.fromEntries(itens.map((i) => [`resposta-${i.id}`, valor])), ...extra };
}

async function ateADescarga(placa: string, nomeTombador = "Tombador 1") {
  const id = await ateOPatio(placa);
  await ok(s.convocar(dados, autor, id, { tombadorId: await tombador(nomeTombador) }));
  await ok(s.registrarChegada(dados, autor, id));
  await ok(s.salvarChecklist(dados, autor, id, await respostas("conforme")));
  await ok(s.iniciarDescarga(dados, autor, id));
  return id;
}

test("placas antiga e Mercosul", () => {
  expect(lerPlaca("abc-1234")).toBe("ABC1234");
  expect(lerPlaca(" abc1d23 ")).toBe("ABC1D23");
  expect(lerPlaca("AB12345")).toBeNull();
});

test("um caminhão percorre o fluxo inteiro", async () => {
  const id = await entrar("ABC1D23", soja, { pesoBruto: "57.300", motorista: "José" });
  await ok(s.iniciarClassificacao(dados, autor, id));
  await ok(s.concluirClassificacao(dados, autor, id, { ...(await medidas(soja)), decisao: "liberar" }));
  await ok(s.convocar(dados, autor, id, { tombadorId: await tombador("Tombador 2") }));
  await ok(s.registrarSaidaDoPatio(dados, autor, id));
  await ok(s.registrarChegada(dados, autor, id));
  await ok(s.salvarChecklist(dados, autor, id, await respostas("conforme")));
  await ok(s.iniciarDescarga(dados, autor, id));
  await ok(s.finalizarDescarga(dados, autor, id, { "silo-0": await silo("Silo 1") }));
  await ok(s.registrarSaida(dados, autor, id, { tara: "17.300" }));

  const c = await carga("ABC1D23");
  expect(c).toMatchObject({ numero: 1, status: "finalizada", destinos: [{ siloNome: "Silo 1", percentual: 100 }] });
  expect(pesoLiquido(c)).toBe(40000);
  expect(Object.keys(c.marcos)).toHaveLength(10);
  expect((await dados.listar("eventosCarga")).map((e) => e.titulo)).toEqual([
    "Entrada na unidade",
    "Início da classificação",
    "Classificação concluída",
    "Carga liberada para o pátio",
    "Convocado para Tombador 2",
    "Saída do pátio",
    "Chegada em Tombador 2",
    "Checklist aprovado",
    "Início da descarga",
    "Fim da descarga",
    "Saída da unidade",
  ]);
  expect(await s.buscarVeiculo(dados, "abc1d23")).toEqual({ motorista: "José", transportadora: null });
});

test("o mesmo caminhão não entra duas vezes, mas volta depois de sair", async () => {
  const id = await ateADescarga("ABC1D23");
  await erro(s.registrarEntrada(dados, autor, { placa: "ABC-1D23", produtoId: soja }), "placa");
  await ok(s.finalizarDescarga(dados, autor, id, { "silo-0": await silo("Silo 1") }));
  await ok(s.registrarSaida(dados, autor, id, {}));
  await entrar("ABC1D23");
  expect((await carga("ABC1D23")).numero).toBe(2);
});

test("cliques simultâneos não duplicam entrada nem descarga", async () => {
  const entradas = await Promise.all(
    [1, 2, 3].map(() => s.registrarEntrada(dados, autor, { placa: "XYZ9A88", produtoId: soja })),
  );
  expect(entradas.filter((r) => r.ok)).toHaveLength(1);

  const id = await ateADescarga("ABC1D23");
  const fim = { "silo-0": await silo("Silo 1") };
  const fins = await Promise.all([1, 2].map(() => s.finalizarDescarga(dados, autor, id, fim)));
  expect(fins.filter((r) => r.ok)).toHaveLength(1);
});

test("não dá para pular etapas", async () => {
  const id = await entrar("ABC1D23");
  await recusa(s.concluirClassificacao(dados, autor, id, { decisao: "liberar" }));
  await recusa(s.convocar(dados, autor, id, { tombadorId: await tombador("Tombador 1") }));
  await recusa(s.iniciarDescarga(dados, autor, id));
  await recusa(s.registrarSaida(dados, autor, id, {}));
});

test("liberar fora do padrão, reter e recusar exigem explicação", async () => {
  const id = await entrar("ABC1D23");
  await ok(s.iniciarClassificacao(dados, autor, id));
  const altas = await medidas(soja, "50");
  await erro(s.concluirClassificacao(dados, autor, id, { ...altas, decisao: "liberar" }), "observacao");
  await erro(s.concluirClassificacao(dados, autor, id, { ...altas, decisao: "reter" }), "observacao");
  await erro(s.concluirClassificacao(dados, autor, id, { ...altas, observacao: "x" }), "decisao");
  await ok(s.concluirClassificacao(dados, autor, id, { ...altas, decisao: "reter", observacao: "Umidade alta" }));
  expect(await carga("ABC1D23")).toMatchObject({ status: "retida", motivo: "Umidade alta" });

  await erro(s.resolverRetida(dados, autor, id, { decisao: "liberar" }), "motivo");
  await ok(s.resolverRetida(dados, autor, id, { decisao: "recusar", motivo: "Sem secador" }));
  await ok(s.registrarSaida(dados, autor, id, {}));
  const c = await carga("ABC1D23");
  expect(c.status).toBe("recusada");
  expect(c.marcos.saida).toBeDefined();
});

test("passar à frente do mesmo produto exige justificativa; produto diferente não", async () => {
  await ateOPatio("AAA1A11");
  const segundo = await ateOPatio("BBB2B22");
  const outroProduto = await ateOPatio("CCC3C33", milho);
  const tombadorId = await tombador("Tombador 1");
  await ok(s.convocar(dados, autor, outroProduto, { tombadorId }));
  await erro(s.convocar(dados, autor, segundo, { tombadorId }), "justificativa");
  await ok(s.convocar(dados, autor, segundo, { tombadorId, justificativa: "Carga prioritária" }));
  expect((await consultar(dados, { entidade: "Fila do pátio" })).total).toBe(1);
});

test("reordena a fila com justificativa e auditoria", async () => {
  for (const p of ["AAA1A11", "BBB2B22", "CCC3C33"]) await ateOPatio(p);
  const { id } = await carga("CCC3C33");
  await erro(s.moverNaFila(dados, autor, id, { posicao: "1" }), "justificativa");
  await erro(s.moverNaFila(dados, autor, id, { posicao: "9", justificativa: "x" }), "posicao");
  await ok(s.moverNaFila(dados, autor, id, { posicao: "1", justificativa: "Motorista passando mal" }));
  expect((await s.filaDoPatio(dados)).map((c) => c.placa)).toEqual(["CCC3C33", "AAA1A11", "BBB2B22"]);
  expect((await consultar(dados, {})).entradas[0].mudancas[0]).toEqual({ campo: "Posição", antes: "3", depois: "1" });
});

test("quem não se apresenta volta para o início da fila", async () => {
  const a = await ateOPatio("AAA1A11");
  await ateOPatio("BBB2B22");
  await ok(s.convocar(dados, autor, a, { tombadorId: await tombador("Tombador 1") }));
  await ok(s.devolverAoPatio(dados, autor, a, { justificativa: "Não se apresentou" }));
  expect((await s.filaDoPatio(dados)).map((c) => c.placa)).toEqual(["AAA1A11", "BBB2B22"]);
  expect((await carga("AAA1A11")).marcos.convocacao).toBeUndefined();
});

test("tombador em manutenção não recebe convocação nem inicia descarga", async () => {
  const id = await ateOPatio("AAA1A11");
  const tombadorId = await tombador("Tombador 1");
  const parar = (situacao: "operando" | "manutencao") =>
    dados.transacao((tx) => tx.atualizar("tombadores", tombadorId, { situacao }));
  await parar("manutencao");
  await erro(s.convocar(dados, autor, id, { tombadorId }), "tombadorId");
  await parar("operando");
  await ok(s.convocar(dados, autor, id, { tombadorId }));
  await ok(s.registrarChegada(dados, autor, id));
  await ok(s.salvarChecklist(dados, autor, id, await respostas("conforme")));
  await parar("manutencao");
  await recusa(s.iniciarDescarga(dados, autor, id));
});

test("pendência no checklist bloqueia a descarga até refazer", async () => {
  const id = await ateOPatio("AAA1A11");
  await ok(s.convocar(dados, autor, id, { tombadorId: await tombador("Tombador 1") }));
  await ok(s.registrarChegada(dados, autor, id));
  await recusa(s.iniciarDescarga(dados, autor, id));

  const [p] = await dados.listar("itensChecklist");
  const ruim = { [`resposta-${p.id}`]: "nao_conforme" };
  await erro(s.salvarChecklist(dados, autor, id, {}), `resposta-${p.id}`);
  await erro(s.salvarChecklist(dados, autor, id, await respostas("conforme", ruim)), `observacao-${p.id}`);
  const comObservacao = { ...ruim, [`observacao-${p.id}`]: "Freio solto" };
  await ok(s.salvarChecklist(dados, autor, id, await respostas("conforme", comObservacao)));
  await recusa(s.iniciarDescarga(dados, autor, id));
  await ok(s.salvarChecklist(dados, autor, id, await respostas("conforme")));
  await ok(s.iniciarDescarga(dados, autor, id));
  expect((await carga("AAA1A11")).checklists.map((c) => c.aprovado)).toEqual([false, true]);
});

test("trocar de tombador invalida a chegada e o checklist", async () => {
  const id = await ateOPatio("AAA1A11");
  await ok(s.convocar(dados, autor, id, { tombadorId: await tombador("Tombador 1") }));
  await ok(s.registrarChegada(dados, autor, id));
  await ok(s.salvarChecklist(dados, autor, id, await respostas("conforme")));
  await new Promise((r) => setTimeout(r, 5));
  await ok(
    s.redirecionar(dados, autor, id, { tombadorId: await tombador("Tombador 3"), justificativa: "Quebra" }),
  );
  expect(await carga("AAA1A11")).toMatchObject({ status: "encaminhado", tombadorNome: "Tombador 3" });
  await ok(s.registrarChegada(dados, autor, id));
  await recusa(s.iniciarDescarga(dados, autor, id));
});

test("um tombador descarrega um caminhão por vez", async () => {
  await ateADescarga("AAA1A11");
  const b = await ateOPatio("BBB2B22");
  await ok(s.convocar(dados, autor, b, { tombadorId: await tombador("Tombador 1") }));
  await ok(s.registrarChegada(dados, autor, b));
  await ok(s.salvarChecklist(dados, autor, b, await respostas("conforme")));
  expect(await s.iniciarDescarga(dados, autor, b)).toMatchObject({
    ok: false,
    mensagem: expect.stringContaining("AAA1A11"),
  });
});

test("destino: produto certo, divisão que soma 100% e correção auditada", async () => {
  const id = await ateADescarga("AAA1A11");
  const [um, dois, tres] = await Promise.all(["Silo 1", "Silo 2", "Silo 3"].map(silo));
  await erro(s.finalizarDescarga(dados, autor, id, {}), "silo-0");
  await erro(s.finalizarDescarga(dados, autor, id, { "silo-0": tres }), "silo-0");
  const divisao = (a: string, b: string) => ({ "silo-0": um, "percentual-0": a, "silo-1": dois, "percentual-1": b });
  await erro(s.finalizarDescarga(dados, autor, id, divisao("60", "30")), "destinos");
  await erro(s.finalizarDescarga(dados, autor, id, { ...divisao("60", "40"), "silo-1": um }), "silo-1");
  await ok(s.finalizarDescarga(dados, autor, id, divisao("62,5", "37,5")));
  await ok(s.registrarSaida(dados, autor, id, {}));

  await erro(s.corrigirDestino(dados, autor, id, { "silo-0": dois }), "justificativa");
  await ok(s.corrigirDestino(dados, autor, id, { "silo-0": dois, justificativa: "Válvula errada" }));
  expect((await carga("AAA1A11")).destinos).toMatchObject([{ siloNome: "Silo 2", percentual: 100 }]);
  expect((await consultar(dados, { entidade: "Cargas" })).entradas[0].mudancas[0]).toEqual({
    campo: "Destino",
    antes: "Silo 1 62,5%, Silo 2 37,5%",
    depois: "Silo 2",
  });
});

test("tara precisa ser menor que o bruto", async () => {
  const id = await ateADescarga("AAA1A11");
  await ok(s.finalizarDescarga(dados, autor, id, { "silo-0": await silo("Silo 1") }));
  await erro(s.registrarSaida(dados, autor, id, { pesoBruto: "40.000", tara: "41.000" }), "tara");
  await ok(s.registrarSaida(dados, autor, id, { pesoBruto: "40.000", tara: "15.000" }));
  expect(pesoLiquido(await carga("AAA1A11"))).toBe(25000);
});

test("cancelar exige motivo e não vale depois de iniciar a descarga", async () => {
  const id = await entrar("AAA1A11");
  await erro(s.cancelarCarga(dados, autor, id, {}), "motivo");
  await ok(s.cancelarCarga(dados, autor, id, { motivo: "Placa digitada errada" }));
  await entrar("AAA1A11");
  const outra = await ateADescarga("BBB2B22");
  await recusa(s.cancelarCarga(dados, autor, outra, { motivo: "x" }));
});

test("a espera atual usa o marco e o limite da etapa", async () => {
  await ateOPatio("AAA1A11");
  const c = await carga("AAA1A11");
  const [limites] = await dados.listar("limitesAlerta");
  expect(esperaAtual(c, limites)).toEqual({ desde: c.marcos.entradaPatio, limite: 120, etapa: "patio" });
});

test("arquivo da fase 1 abre sem perder nada e a versão muda a cada gravação", async () => {
  const { caminho, dados: antigo } = novoArmazenamento();
  await antigo.listar("produtos");
  const conteudo = JSON.parse(readFileSync(caminho, "utf8"));
  for (const nova of ["cargas", "eventosCarga", "veiculos"]) delete conteudo.dados[nova];
  writeFileSync(caminho, JSON.stringify(conteudo));

  dados = criarArmazenamentoEmArquivo(caminho, dadosIniciais);
  expect(await dados.listar("cargas")).toEqual([]);
  expect(await dados.listar("silos")).toHaveLength(4);
  const antes = await dados.versao();
  [soja] = (await dados.listar("produtos")).map((p) => p.id);
  await entrar("AAA1A11");
  expect(await dados.versao()).not.toBe(antes);
});
