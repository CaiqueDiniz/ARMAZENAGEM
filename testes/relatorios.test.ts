import { mkdirSync, writeFileSync } from "node:fs";
import { strFromU8, unzipSync } from "fflate";
import { expect, test } from "vitest";
import { gerarRegistro } from "@/lib/pdf/registros";
import { gerarExcel } from "@/lib/relatorios/excel";
import { montarRelatorio, RELATORIOS, type TipoRelatorio } from "@/lib/relatorios/montar";
import { gerarPdf } from "@/lib/relatorios/pdf";
import type { Carga } from "@/lib/dados/tipos";
import { inserirCarga, novoArmazenamento } from "./apoio";

const PASTA = process.env.SALVAR_ARQUIVOS;
const salvar = (nome: string, conteudo: Uint8Array) => {
  if (!PASTA) return;
  mkdirSync(PASTA, { recursive: true });
  writeFileSync(`${PASTA}/${nome}`, conteudo);
};
const periodo = { de: "2026-03-01", ate: "2026-03-31" };

async function comMovimento(quantas = 3) {
  const { dados } = novoArmazenamento();
  const silos = await dados.listar("silos");
  const cargas: Carga[] = [];
  for (let i = 0; i < quantas; i++) {
    const em = (min: number) => new Date(Date.parse("2026-03-02T12:00:00.000Z") + (i * 240 + min) * 60000).toISOString();
    cargas.push(
      await inserirCarga(dados, {
        placa: `ABC1D${String(i % 100).padStart(2, "0")}`,
        ticket: i === 0 ? "=1+1" : null,
        transportadora: "Transportes <São José> & Filhos",
        motorista: "João da Conceição",
        tara: i === 1 ? null : 16500,
        marcos: {
          entrada: em(0), inicioClassificacao: em(5), fimClassificacao: em(15), entradaPatio: em(15), convocacao: em(60),
          saidaPatio: em(65), chegadaTombador: em(70), inicioDescarga: em(80), fimDescarga: em(110), saida: em(125),
        },
        classificacao: {
          por: "Classificador Teste",
          observacao: "Amostra repetida a pedido do motorista.",
          itens: [
            { nome: "Umidade", unidade: "%", limite: 14, valor: 14.8, foraDoPadrao: true },
            { nome: "Impurezas", unidade: "%", limite: 1, valor: 0.6, foraDoPadrao: false },
          ],
        },
        destinos: [
          { siloId: silos[0].id, siloNome: silos[0].nome, percentual: 60 },
          { siloId: silos[1].id, siloNome: silos[1].nome, percentual: 40 },
        ],
        checklists: [
          {
            em: em(75), por: "Operador Teste", tombador: "Tombador 1", aprovado: true,
            respostas: (await dados.listar("itensChecklist")).map((i) => ({
              pergunta: i.nome, obrigatorio: true, resposta: "conforme" as const, observacao: null,
            })),
          },
        ],
      }),
    );
  }
  await dados.transacao(async (tx) => {
    for (const c of cargas) {
      await tx.inserir("eventosCarga", { cargaId: c.id, titulo: "Fim da descarga", detalhe: "Silo 1", usuarioId: "x", usuarioNome: "Operador Teste" });
    }
  });
  return { dados, cargas };
}

test("todos os relatórios geram PDF e Excel, com e sem registros", async () => {
  const { dados } = await comMovimento();
  const vazio = novoArmazenamento().dados;
  for (const tipo of Object.keys(RELATORIOS) as TipoRelatorio[]) {
    const r = await montarRelatorio(dados, tipo, periodo);
    for (const s of r.secoes) {
      for (const linha of s.linhas) expect(linha, `${tipo}: ${s.titulo}`).toHaveLength(s.colunas.length);
    }
    const pdf = await gerarPdf(r, "Gerado em teste");
    expect(Buffer.from(pdf.slice(0, 5)).toString()).toBe("%PDF-");
    const excel = gerarExcel(r, "Gerado em teste");
    expect(Object.keys(unzipSync(excel)).filter((n) => n.includes("worksheets/"))).toHaveLength(r.secoes.length + 1);
    salvar(`${tipo}.pdf`, pdf);
    salvar(`${tipo}.xlsx`, excel);
    const semNada = await montarRelatorio(vazio, tipo, periodo);
    await gerarPdf(semNada, "Gerado em teste");
    gerarExcel(semNada, "Gerado em teste");
  }
});

test("o Excel guarda números e datas de verdade e não aceita fórmula digitada", async () => {
  const { dados } = await comMovimento();
  const r = await montarRelatorio(dados, "cargas", periodo);
  const folha = strFromU8(unzipSync(gerarExcel(r, "x"))["xl/worksheets/sheet2.xml"]);
  // Entrada às 12:00 UTC, 09:00 na unidade: 46083 dias e 9 horas na contagem do Excel.
  expect(folha).toContain('<c r="G2" s="2"><v>46083.375</v></c>');
  expect(folha).toContain('<c r="M2" s="7"><v>33500</v></c>');
  expect(folha).toContain('t="inlineStr"><is><t xml:space="preserve">=1+1</t>');
  expect(folha).not.toContain("<f>");
  expect(folha).toContain("&lt;São José&gt; &amp; Filhos");
});

test("cada relatório usa só os próprios filtros", async () => {
  const { dados } = await comMovimento();
  const [s1] = await dados.listar("silos");
  const r = await montarRelatorio(dados, "recebimentos", { ...periodo, silo: s1.id, placa: "abc1d00", status: "cancelada" });
  expect(r.filtros).toEqual([["Silo ou armazém", "Silo 1"], ["Placa", "ABC1D00"]]);
  expect(r.secoes[1].linhas).toHaveLength(1);
  expect(r.secoes[0].linhas).toEqual([["Silo 1", 1, 0, 20100]]);
});

test("os registros para impressão só existem depois da etapa", async () => {
  const { dados, cargas } = await comMovimento(1);
  for (const tipo of ["classificacao", "descarga"] as const) {
    const r = await gerarRegistro(dados, tipo, cargas[0].id, "Emitido em teste");
    expect(r?.nome).toBe(`${tipo}-carga-1-ABC1D00`);
    salvar(`registro-${tipo}.pdf`, r!.arquivo);
  }
  const nova = await inserirCarga(dados, { marcos: { entrada: "2026-03-02T12:00:00.000Z" }, status: "aguardando_classificacao" });
  expect(await gerarRegistro(dados, "classificacao", nova.id, "x")).toBeNull();
  expect(await gerarRegistro(dados, "descarga", nova.id, "x")).toBeNull();
  expect(await gerarRegistro(dados, "descarga", "nao-existe", "x")).toBeNull();
});
