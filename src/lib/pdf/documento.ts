import { resolve } from "node:path";
import PDFDocument from "pdfkit";

const FONTES = {
  normal: "barlow/files/barlow-latin-400-normal.woff",
  forte: "barlow/files/barlow-latin-600-normal.woff",
  titulo: "barlow-semi-condensed/files/barlow-semi-condensed-latin-600-normal.woff",
};

/** O pdfkit só lê PNG e JPEG. */
const LOGO = "src/componentes/logo-bunge-branco.png";

export const CORES = {
  marinho: "#0b2149",
  azul: "#1a4fa0",
  linha: "#d3ddec",
  contorno: "#7f90ad",
  gelo: "#f4f7fc",
  tinta: "#10203f",
  suave: "#52617e",
  vermelho: "#ab241c",
  branco: "#ffffff",
};

export const MARGEM = 36;
const ALTURA_FAIXA = 52;
const ALTURA_RODAPE = 34;

export type Documento = PDFKit.PDFDocument;

/**
 * Base das folhas do sistema: faixa azul com o nome e o título em todas as
 * páginas e, no rodapé, quem gerou, quando e o número da página.
 */
export async function criarPdf(
  opcoes: { titulo: string; deitado?: boolean; geradoPor: string },
  desenhar: (doc: Documento) => void,
): Promise<Uint8Array<ArrayBuffer>> {
  const doc = new PDFDocument({
    size: "A4",
    layout: opcoes.deitado ? "landscape" : "portrait",
    margins: { top: ALTURA_FAIXA + 20, bottom: ALTURA_RODAPE + 10, left: MARGEM, right: MARGEM },
    bufferPages: true,
    // A primeira página só pode nascer depois que as fontes estiverem registradas.
    autoFirstPage: false,
    info: { Title: opcoes.titulo, Author: "Bunge, recebimento de grãos" },
    lang: "pt-BR",
  });
  for (const [nome, arquivo] of Object.entries(FONTES)) {
    doc.registerFont(nome, resolve(/*turbopackIgnore: true*/ process.cwd(), "node_modules/@fontsource", arquivo));
  }

  const logo = resolve(/*turbopackIgnore: true*/ process.cwd(), LOGO);

  const partes: Buffer[] = [];
  const pronto = new Promise<void>((ok, erro) => {
    doc.on("data", (parte: Buffer) => partes.push(parte));
    doc.on("end", ok);
    doc.on("error", erro);
  });

  doc.on("pageAdded", () => {
    doc.save();
    doc.rect(0, 0, doc.page.width, ALTURA_FAIXA).fill(CORES.marinho);
    doc.image(logo, MARGEM, 8, { height: 21 });
    doc.fillColor(CORES.branco).font("normal").fontSize(8.5).text("Recebimento de grãos", MARGEM, 33, { lineBreak: false });
    const largura = doc.page.width - 2 * MARGEM;
    doc.font("titulo").fontSize(15).text(opcoes.titulo, MARGEM, 18, { width: largura, align: "right", lineBreak: false });
    doc.restore();
    doc.fillColor(CORES.tinta).font("normal").fontSize(9);
    doc.x = MARGEM;
    doc.y = ALTURA_FAIXA + 20;
  });
  doc.addPage();
  desenhar(doc);

  const { start, count } = doc.bufferedPageRange();
  for (let i = start; i < start + count; i++) {
    doc.switchToPage(i);
    // O rodapé fica abaixo da margem; sem isto o pdfkit abriria outra página.
    doc.page.margins.bottom = 0;
    const y = doc.page.height - ALTURA_RODAPE;
    const largura = doc.page.width - 2 * MARGEM;
    doc.fillColor(CORES.suave).font("normal").fontSize(8);
    doc.text(opcoes.geradoPor, MARGEM, y, { lineBreak: false });
    doc.text(`Página ${i - start + 1} de ${count}`, MARGEM, y, { width: largura, align: "right", lineBreak: false });
  }
  doc.end();
  await pronto;
  return new Uint8Array(Buffer.concat(partes));
}

export const larguraUtil = (doc: Documento) => doc.page.width - 2 * MARGEM;
export const fimDaPagina = (doc: Documento) => doc.page.height - doc.page.margins.bottom;

/** Passa para a próxima página se não couber a altura pedida. Devolve se passou. */
export function garantirEspaco(doc: Documento, altura: number): boolean {
  if (doc.y + altura <= fimDaPagina(doc)) return false;
  doc.addPage();
  return true;
}

export function tituloDeSecao(doc: Documento, texto: string, acompanha = 60) {
  garantirEspaco(doc, acompanha);
  doc.moveDown(0.8);
  doc.fillColor(CORES.marinho).font("titulo").fontSize(13).text(texto, MARGEM, doc.y);
  doc.moveDown(0.35);
  doc.fillColor(CORES.tinta).font("normal").fontSize(9);
}

/** Rótulos e valores em colunas, como uma ficha. */
export function ficha(doc: Documento, dados: [rotulo: string, valor: string][], colunas = 3) {
  const vao = 14;
  const largura = (larguraUtil(doc) - vao * (colunas - 1)) / colunas;
  for (let i = 0; i < dados.length; i += colunas) {
    const linha = dados.slice(i, i + colunas);
    doc.font("forte").fontSize(10);
    const altura = 12 + Math.max(...linha.map(([, valor]) => doc.heightOfString(valor || " ", { width: largura }))) + 7;
    garantirEspaco(doc, altura);
    const y = doc.y;
    linha.forEach(([rotulo, valor], c) => {
      const x = MARGEM + c * (largura + vao);
      doc.fillColor(CORES.suave).font("normal").fontSize(8).text(rotulo, x, y, { width: largura, lineBreak: false });
      doc.fillColor(CORES.tinta).font("forte").fontSize(10).text(valor, x, y + 11, { width: largura });
    });
    doc.x = MARGEM;
    doc.y = y + altura;
  }
}

export type ColunaPdf = { titulo: string; peso: number; direita?: boolean };
export type CelulaPdf = string | { texto: string; cor: string };

const RESPIRO = 4;
const LATERAL = 6;

/** Tabela com o cabeçalho repetido em cada página e linhas que crescem com o texto. */
export function tabela(doc: Documento, colunas: ColunaPdf[], linhas: CelulaPdf[][], corpo = 8.5) {
  const soma = colunas.reduce((s, c) => s + c.peso, 0);
  const larguras = colunas.map((c) => (larguraUtil(doc) * c.peso) / soma);
  const inicios = larguras.map((_, i) => MARGEM + larguras.slice(0, i).reduce((s, l) => s + l, 0));
  const escrita = (i: number) => ({
    width: larguras[i] - 2 * LATERAL,
    align: colunas[i].direita ? ("right" as const) : ("left" as const),
  });
  const textos = (linha: CelulaPdf[]) => linha.map((c) => (typeof c === "string" ? c : c.texto));
  const alturaDe = (celulas: string[]) =>
    Math.max(corpo * 1.2, ...celulas.map((t, i) => (t ? doc.heightOfString(t, escrita(i)) : 0))) + 2 * RESPIRO;

  const cabecalho = () => {
    doc.font("forte").fontSize(corpo);
    const titulos = colunas.map((c) => c.titulo);
    const altura = alturaDe(titulos);
    const y = doc.y;
    doc.rect(MARGEM, y, larguraUtil(doc), altura).fill(CORES.marinho);
    doc.fillColor(CORES.branco);
    titulos.forEach((t, i) => doc.text(t, inicios[i] + LATERAL, y + RESPIRO, escrita(i)));
    doc.y = y + altura;
    doc.font("normal").fontSize(corpo);
  };

  garantirEspaco(doc, 60);
  cabecalho();
  linhas.forEach((linha, n) => {
    const altura = alturaDe(textos(linha));
    if (garantirEspaco(doc, altura)) cabecalho();
    const y = doc.y;
    if (n % 2) doc.rect(MARGEM, y, larguraUtil(doc), altura).fill(CORES.gelo);
    linha.forEach((c, i) => {
      const [texto, cor] = typeof c === "string" ? [c, CORES.tinta] : [c.texto, c.cor];
      if (texto) doc.fillColor(cor).text(texto, inicios[i] + LATERAL, y + RESPIRO, escrita(i));
    });
    doc.y = y + altura;
  });
  doc.x = MARGEM;
  doc
    .moveTo(MARGEM, doc.y)
    .lineTo(MARGEM + larguraUtil(doc), doc.y)
    .lineWidth(0.5)
    .stroke(CORES.contorno);
  doc.fillColor(CORES.tinta);
}

/** Linhas para assinar à mão, lado a lado, sempre juntas na mesma página. */
export function assinaturas(doc: Documento, nomes: [papel: string, nome: string][]) {
  const vao = 30;
  const largura = (larguraUtil(doc) - vao * (nomes.length - 1)) / nomes.length;
  garantirEspaco(doc, 95);
  const y = doc.y + 58;
  nomes.forEach(([papel, nome], i) => {
    const x = MARGEM + i * (largura + vao);
    doc.moveTo(x, y).lineTo(x + largura, y).lineWidth(0.7).stroke(CORES.tinta);
    doc.fillColor(CORES.tinta).font("forte").fontSize(9).text(nome || " ", x, y + 5, { width: largura, align: "center", lineBreak: false });
    doc.fillColor(CORES.suave).font("normal").fontSize(8).text(papel, x, y + 18, { width: largura, align: "center", lineBreak: false });
  });
  doc.x = MARGEM;
  doc.y = y + 32;
}
