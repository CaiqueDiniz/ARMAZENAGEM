import { strToU8, zipSync } from "fflate";
import { paraCampoDataHora } from "../datas";
import type { Celula, Coluna, Formato, Relatorio } from "./tipos";

/** Posição de cada estilo em "cellXfs", no arquivo de estilos. */
const ESTILO = { texto: 0, cabecalho: 1, dataHora: 2, inteiro: 3, numero: 4, titulo: 5, negrito: 6, quilos: 7 };
const DO_FORMATO: Record<Formato, number> = {
  texto: ESTILO.texto,
  inteiro: ESTILO.inteiro,
  quilos: ESTILO.quilos,
  minutos: ESTILO.inteiro,
  numero: ESTILO.numero,
  dataHora: ESTILO.dataHora,
};

const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const PLANILHA = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
const RELACOES = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const PACOTE = "http://schemas.openxmlformats.org/package/2006";

const escapar = (texto: string) =>
  texto
    // Caracteres de controle não podem existir em XML e fazem o Excel recusar o arquivo.
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

/** Nome da coluna: 0 é A, 26 é AA. */
function letra(i: number): string {
  return (i >= 26 ? letra(Math.floor(i / 26) - 1) : "") + String.fromCharCode(65 + (i % 26));
}

/** O Excel conta dias desde 1900 e não conhece fuso: vai o horário da unidade. */
const paraDataDoExcel = (iso: string) => Date.parse(`${paraCampoDataHora(new Date(iso))}Z`) / 86400000 + 25569;

/** Texto vai sempre como texto: um "=..." digitado em um campo não vira fórmula. */
function celula(lugar: string, valor: Celula, estilo: number): string {
  if (valor === null || valor === "") return "";
  if (typeof valor === "number") return `<c r="${lugar}" s="${estilo}"><v>${valor}</v></c>`;
  return `<c r="${lugar}" s="${estilo}" t="inlineStr"><is><t xml:space="preserve">${escapar(valor)}</t></is></c>`;
}

function escrever(lugar: string, valor: Celula, formato: Formato): string {
  if (formato === "dataHora" && typeof valor === "string" && valor) {
    return celula(lugar, paraDataDoExcel(valor), ESTILO.dataHora);
  }
  return celula(lugar, valor, typeof valor === "number" ? DO_FORMATO[formato] : ESTILO.texto);
}

const UNIDADES: Partial<Record<Formato, string>> = { quilos: " (kg)", minutos: " (min)" };
export const tituloComUnidade = (c: Coluna) => c.titulo + (UNIDADES[c.formato] ?? "");

type Folha = { nome: string; xml: string };

const folhaXml = (larguras: number[], linhas: string[], extras: { antes?: string; depois?: string } = {}) =>
  `${XML}<worksheet xmlns="${PLANILHA}">${extras.antes ?? ""}<cols>${larguras
    .map((l, i) => `<col min="${i + 1}" max="${i + 1}" width="${l}" customWidth="1"/>`)
    .join("")}</cols><sheetData>${linhas.join("")}</sheetData>${extras.depois ?? ""}</worksheet>`;

function folhaDeResumo(r: Relatorio, geradoPor: string): Folha {
  const linhas: [string, string][] = [r.periodo, ...r.filtros, ["", ""], ...r.resumo, ["", ""], ["Gerado", geradoPor]];
  return {
    nome: "Resumo",
    xml: folhaXml(
      [34, 52],
      [
        `<row r="1">${celula("A1", r.titulo, ESTILO.titulo)}</row>`,
        ...linhas.map(([rotulo, valor], i) => {
          const n = i + 3;
          return `<row r="${n}">${celula(`A${n}`, rotulo, ESTILO.negrito)}${celula(`B${n}`, valor, ESTILO.texto)}</row>`;
        }),
      ],
    ),
  };
}

function folhaDeDados(nome: string, colunas: Coluna[], linhas: Celula[][]): Folha {
  const titulos = colunas.map(tituloComUnidade);
  const fim = `${letra(colunas.length - 1)}${linhas.length + 1}`;
  return {
    nome,
    xml: folhaXml(
      colunas.map((c, i) => Math.max(titulos[i].length + 4, c.formato === "dataHora" ? 17 : c.peso * 1.4)),
      [
        `<row r="1">${titulos.map((t, i) => celula(`${letra(i)}1`, t, ESTILO.cabecalho)).join("")}</row>`,
        ...linhas.map(
          (linha, l) =>
            `<row r="${l + 2}">${linha.map((v, i) => escrever(`${letra(i)}${l + 2}`, v, colunas[i].formato)).join("")}</row>`,
        ),
      ],
      {
        // O cabeçalho fica parado ao rolar e já vem com filtro.
        antes: '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>',
        depois: `<autoFilter ref="A1:${fim}"/>`,
      },
    ),
  };
}

const ESTILOS = `${XML}<styleSheet xmlns="${PLANILHA}">
<numFmts count="1"><numFmt numFmtId="164" formatCode="dd/mm/yyyy\\ hh:mm"/></numFmts>
<fonts count="4"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font><font><b/><sz val="16"/><color rgb="FF0B2149"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>
<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF0B2149"/></patternFill></fill></fills>
<borders count="1"><border/></borders>
<cellStyleXfs count="1"><xf/></cellStyleXfs>
<cellXfs count="8"><xf/><xf fontId="1" fillId="2" applyFont="1" applyFill="1"/><xf numFmtId="164" applyNumberFormat="1"/><xf numFmtId="1" applyNumberFormat="1"/><xf numFmtId="4" applyNumberFormat="1"/><xf fontId="2" applyFont="1"/><xf fontId="3" applyFont="1"/><xf numFmtId="3" applyNumberFormat="1"/></cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;

/** Uma folha de resumo e uma folha para cada seção do relatório. */
export function gerarExcel(r: Relatorio, geradoPor: string): Uint8Array<ArrayBuffer> {
  const folhas = [
    folhaDeResumo(r, geradoPor),
    // Nome de folha tem no máximo 31 letras e não aceita alguns sinais.
    ...r.secoes.map((s) => folhaDeDados(s.titulo.replace(/[[\]:*?/\\]/g, " ").slice(0, 31), s.colunas, s.linhas)),
  ];
  const arquivos: Record<string, string> = {
    "[Content_Types].xml": `${XML}<Types xmlns="${PACOTE}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${folhas
      .map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`)
      .join("")}</Types>`,
    "_rels/.rels": `${XML}<Relationships xmlns="${PACOTE}/relationships"><Relationship Id="rId1" Type="${RELACOES}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    "xl/workbook.xml": `${XML}<workbook xmlns="${PLANILHA}" xmlns:r="${RELACOES}"><sheets>${folhas
      .map((f, i) => `<sheet name="${escapar(f.nome)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`)
      .join("")}</sheets></workbook>`,
    "xl/_rels/workbook.xml.rels": `${XML}<Relationships xmlns="${PACOTE}/relationships">${folhas
      .map((_, i) => `<Relationship Id="rId${i + 1}" Type="${RELACOES}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`)
      .join("")}<Relationship Id="rId${folhas.length + 1}" Type="${RELACOES}/styles" Target="styles.xml"/></Relationships>`,
    "xl/styles.xml": ESTILOS,
  };
  folhas.forEach((f, i) => (arquivos[`xl/worksheets/sheet${i + 1}.xml`] = f.xml));
  return zipSync(Object.fromEntries(Object.entries(arquivos).map(([nome, texto]) => [nome, strToU8(texto)])), { level: 3 });
}
