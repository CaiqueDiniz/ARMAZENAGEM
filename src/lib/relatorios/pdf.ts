import { CORES, criarPdf, ficha, tabela, tituloDeSecao } from "../pdf/documento";
import { alinhaDireita, escreverCelula, tituloNaTela } from "./escrever";
import type { Relatorio } from "./tipos";

/** Com mais linhas que isso, o Excel atende melhor do que centenas de páginas. */
export const MAXIMO_LINHAS_PDF = 3000;

export const totalDeLinhas = (r: Relatorio) => r.secoes.reduce((s, x) => s + x.linhas.length, 0);

export function gerarPdf(r: Relatorio, geradoPor: string) {
  return criarPdf({ titulo: `Relatório: ${r.titulo.toLowerCase()}`, deitado: true, geradoPor }, (doc) => {
    ficha(doc, [r.periodo, ...r.filtros, ...r.resumo], 4);
    for (const s of r.secoes) {
      const visiveis = s.colunas.map((c, i) => ({ ...c, i })).filter((c) => !c.soExcel);
      tituloDeSecao(doc, s.titulo);
      if (s.linhas.length === 0) {
        doc.fillColor(CORES.suave).text("Nenhum registro com esses filtros.").fillColor(CORES.tinta);
        continue;
      }
      tabela(
        doc,
        visiveis.map((c) => ({ titulo: tituloNaTela(c.titulo, c.formato), peso: c.peso, direita: alinhaDireita(c.formato) })),
        s.linhas.map((linha) => visiveis.map((c) => escreverCelula(linha[c.i], c.formato))),
        8,
      );
    }
  });
}
