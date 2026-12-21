import { pesoLiquido, STATUS } from "../cargas/etapas";
import type { Carga, EventoCarga, Leitura, Parada } from "../dados/tipos";
import { escreverDataHora } from "../datas";
import { medirTempos } from "../indicadores";
import { escreverMedida, escreverMinutos, escreverNumero, escreverPlaca, escreverQuilos } from "../texto";
import { assinaturas, CORES, criarPdf, ficha, MARGEM, tabela, tituloDeSecao, type Documento } from "./documento";

export const REGISTROS = {
  classificacao: { titulo: "Registro de classificação", pronto: (c: Carga) => c.classificacao !== null },
  descarga: { titulo: "Registro de descarga", pronto: (c: Carga) => Boolean(c.marcos.fimDescarga) },
};

export type TipoRegistro = keyof typeof REGISTROS;
export const ehRegistro = (tipo: string): tipo is TipoRegistro => Object.hasOwn(REGISTROS, tipo);

const VAZIO = "Não informado";
const quando = (iso: string | undefined) => (iso ? escreverDataHora(iso) : VAZIO);
const quilos = (n: number | null) => (n === null ? VAZIO : escreverQuilos(n));
const tempo = (n: number | null) => (n === null ? VAZIO : escreverMinutos(n));

function identificacao(doc: Documento, c: Carga) {
  const y = doc.y;
  doc.roundedRect(MARGEM, y, 128, 46, 4).lineWidth(1.5).stroke(CORES.marinho);
  doc.rect(MARGEM + 0.75, y + 0.75, 126.5, 9).fill(CORES.azul);
  doc.fillColor(CORES.marinho).font("titulo").fontSize(22).text(escreverPlaca(c.placa), MARGEM, y + 14, { width: 128, align: "center", lineBreak: false });
  doc.fontSize(17).text(`Carga ${c.numero}, ${c.produtoNome.toLowerCase()}`, MARGEM + 146, y + 5, { lineBreak: false });
  doc.fillColor(CORES.suave).font("normal").fontSize(10).text(`Situação: ${STATUS[c.status].rotulo.toLowerCase()}`, MARGEM + 146, y + 28, { lineBreak: false });
  doc.fillColor(CORES.tinta);
  doc.x = MARGEM;
  doc.y = y + 62;
}

function ocorrencias(doc: Documento, c: Carga) {
  if (!c.ocorrencias.length) return;
  tituloDeSecao(doc, "Ocorrências");
  tabela(
    doc,
    [{ titulo: "Quando", peso: 3 }, { titulo: "Ocorrência", peso: 9 }, { titulo: "Responsável", peso: 4 }],
    c.ocorrencias.map((o) => [escreverDataHora(o.em), o.texto, o.por]),
  );
}

function classificacao(doc: Documento, c: Carga) {
  const { itens, por, observacao } = c.classificacao!;
  identificacao(doc, c);
  ficha(doc, [
    ["Ticket", c.ticket ?? VAZIO],
    ["Transportadora", c.transportadora ?? VAZIO],
    ["Motorista", c.motorista ?? VAZIO],
    ["Entrada na unidade", quando(c.marcos.entrada)],
    ["Início da classificação", quando(c.marcos.inicioClassificacao)],
    ["Fim da classificação", quando(c.marcos.fimClassificacao)],
  ]);
  tituloDeSecao(doc, "Resultado da análise");
  if (itens.length) {
    tabela(
      doc,
      [
        { titulo: "Item", peso: 6 },
        { titulo: "Resultado", peso: 3, direita: true },
        { titulo: "Limite", peso: 3, direita: true },
        { titulo: "Avaliação", peso: 4 },
      ],
      itens.map((i) => [
        i.nome,
        escreverMedida(i.valor, i.unidade),
        i.limite === null ? "Sem limite" : escreverMedida(i.limite, i.unidade),
        i.foraDoPadrao ? { texto: "Acima do limite", cor: CORES.vermelho } : i.limite === null ? "" : "Dentro do limite",
      ]),
      10,
    );
  } else doc.text("Nenhum item foi medido.");
  doc.moveDown(1);
  ficha(doc, [["Classificada por", por], ...(c.motivo && c.motivo !== observacao ? [["Motivo", c.motivo] as [string, string]] : [])], 2);
  if (observacao) ficha(doc, [["Observação", observacao]], 1);
  ocorrencias(doc, c);
  assinaturas(doc, [["Responsável pela classificação", por], ["Motorista", c.motorista ?? ""]]);
}

const RESPOSTAS = { conforme: "Conforme", nao_conforme: "Não conforme" };

function descarga(doc: Documento, c: Carga, eventos: EventoCarga[], paradas: Parada[]) {
  // O último de cada passo: a carga pode ter voltado ao pátio e recomeçado.
  const quem = (titulo: string) => eventos.findLast((e) => e.titulo === titulo)?.usuarioNome ?? VAZIO;
  const tempos = medirTempos(c, paradas);
  const liquido = pesoLiquido(c);
  const operador = quem("Fim da descarga");

  identificacao(doc, c);
  ficha(doc, [
    ["Ticket", c.ticket ?? VAZIO],
    ["Transportadora", c.transportadora ?? VAZIO],
    ["Motorista", c.motorista ?? VAZIO],
    ["Peso bruto", quilos(c.pesoBruto)],
    ["Tara", quilos(c.tara)],
    ["Peso líquido", quilos(liquido)],
  ]);

  tituloDeSecao(doc, "Descarga");
  ficha(doc, [
    ["Tombador", c.tombadorNome ?? VAZIO],
    ["Chegada ao tombador", quando(c.marcos.chegadaTombador)],
    ["Espera no tombador", tempo(tempos.esperaTombador)],
    ["Início", quando(c.marcos.inicioDescarga)],
    ["Fim", quando(c.marcos.fimDescarga)],
    ["Duração", tempo(tempos.descarga)],
    ["Iniciada por", quem("Início da descarga")],
    ["Finalizada por", operador],
    ["Tempo efetivo, sem interrupções", tempo(tempos.efetivo)],
  ]);

  tituloDeSecao(doc, "Destino");
  tabela(
    doc,
    [
      { titulo: "Silo ou armazém", peso: 8 },
      { titulo: "Parte da carga", peso: 3, direita: true },
      { titulo: "Peso recebido", peso: 4, direita: true },
    ],
    c.destinos.map((d) => [
      d.siloNome,
      `${escreverNumero(d.percentual)}%`,
      liquido === null ? "Depende da tara" : escreverQuilos(Math.round((liquido * d.percentual) / 100)),
    ]),
    10,
  );

  const checklist = c.checklists.findLast((x) => x.aprovado) ?? c.checklists.at(-1);
  if (checklist) {
    tituloDeSecao(doc, "Checklist");
    doc.text(
      `${checklist.aprovado ? "Aprovado" : "Com pendência"} em ${escreverDataHora(checklist.em)}, por ${checklist.por}, no ${checklist.tombador}.`,
    );
    doc.moveDown(0.5);
    tabela(
      doc,
      [{ titulo: "Item", peso: 8 }, { titulo: "Resposta", peso: 3 }, { titulo: "Observação", peso: 5 }],
      checklist.respostas.map((r) => [
        r.pergunta,
        r.resposta === "nao_conforme"
          ? { texto: RESPOSTAS.nao_conforme, cor: CORES.vermelho }
          : r.resposta
            ? RESPOSTAS[r.resposta]
            : "Sem resposta",
        r.observacao ?? "",
      ]),
    );
  }

  const daCarga = paradas.filter((p) => p.cargaId === c.id);
  if (daCarga.length) {
    tituloDeSecao(doc, "Paradas durante a descarga");
    tabela(
      doc,
      [{ titulo: "Motivo", peso: 7 }, { titulo: "Início", peso: 4 }, { titulo: "Fim", peso: 4 }, { titulo: "Observação", peso: 5 }],
      daCarga.map((p) => [
        p.motivoNome,
        escreverDataHora(p.inicio),
        p.fim ? escreverDataHora(p.fim) : "Em andamento",
        p.observacao ?? "",
      ]),
    );
  }
  ocorrencias(doc, c);
  assinaturas(doc, [["Operador do tombador", operador === VAZIO ? "" : operador], ["Motorista", c.motorista ?? ""]]);
}

/** Nulo quando a carga não existe ou ainda não chegou nessa etapa. */
export async function gerarRegistro(dados: Leitura, tipo: TipoRegistro, cargaId: string, geradoPor: string) {
  const carga = await dados.buscar("cargas", cargaId);
  if (!carga || !REGISTROS[tipo].pronto(carga)) return null;
  const [eventos, paradas] = await Promise.all([dados.listar("eventosCarga"), dados.listar("paradas")]);
  const arquivo = await criarPdf({ titulo: REGISTROS[tipo].titulo, geradoPor }, (doc) =>
    tipo === "classificacao"
      ? classificacao(doc, carga)
      : descarga(doc, carga, eventos.filter((e) => e.cargaId === cargaId), paradas),
  );
  return { arquivo, nome: `${tipo}-carga-${carga.numero}-${carga.placa}` };
}
