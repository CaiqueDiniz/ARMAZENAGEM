import type {
  Armazenamento,
  Carga,
  Checklist,
  Destino,
  ItemMedido,
  Leitura,
  Registro,
  RespostaChecklist,
  StatusCarga,
  Tombador,
  Transacao,
} from "../dados/tipos";
import { registrar, type Autor } from "../auditoria";
import { falha, type Falha, type Resultado } from "../resultado";
import { paradaAbertaEm } from "../paradas/consulta";
import { lerTexto } from "../formulario";
import { escreverMedida, escreverNumero, escreverPlaca, escreverQuilos, lerNumero, lerPlaca, limpar } from "../texto";
import { checklistAprovado, naUnidade } from "./etapas";

const ENTIDADE = "Cargas";
const PESO_MAXIMO = 120000;

export type Entrada = Record<string, string | undefined>;

const nomeDa = (c: Pick<Carga, "numero" | "placa">) => `Carga ${c.numero}, placa ${escreverPlaca(c.placa)}`;

/** Acrescenta um passo à trajetória da carga. */
export async function anotar(tx: Transacao, autor: Autor, cargaId: string, titulo: string, detalhe: string | null = null) {
  await tx.inserir("eventosCarga", { cargaId, titulo, detalhe, usuarioId: autor.id, usuarioNome: autor.nome });
}

type Passo = {
  campos: Partial<Omit<Carga, keyof Registro>>;
  evento: string;
  detalhe?: string | null;
  mensagem: string;
};

/**
 * Todo avanço de etapa passa por aqui: confere se a carga ainda está onde a
 * tela mostrava, grava a mudança e registra o passo na trajetória. É o que
 * impede duas pessoas de registrarem a mesma descarga.
 */
function avancar(
  armazenamento: Armazenamento,
  autor: Autor,
  id: string,
  de: StatusCarga[],
  passo: (carga: Carga, tx: Transacao, agora: string) => Promise<Passo | Falha> | Passo | Falha,
): Promise<Resultado> {
  return armazenamento.transacao(async (tx) => {
    const carga = await tx.buscar("cargas", id);
    if (!carga) return falha({}, "Esta carga não existe.");
    if (!de.includes(carga.status) || !naUnidade(carga)) {
      return falha({}, "Esta carga já mudou de etapa. Confira a situação atual na tela.");
    }
    const r = await passo(carga, tx, new Date().toISOString());
    if ("ok" in r) return r;
    await tx.atualizar("cargas", id, r.campos);
    await anotar(tx, autor, id, r.evento, r.detalhe ?? null);
    return { ok: true, mensagem: r.mensagem };
  });
}

function lerPeso(bruto: string | undefined): { valor: number | null } | { erro: string } {
  const texto = limpar(bruto);
  if (!texto) return { valor: null };
  const n = lerNumero(texto);
  if (n === null || !Number.isInteger(n) || n < 1 || n > PESO_MAXIMO) {
    return { erro: `Digite o peso em quilos, até ${escreverQuilos(PESO_MAXIMO)}.` };
  }
  return { valor: n };
}

// ---------------------------------------------------------------- Portaria

export async function buscarVeiculo(dados: Leitura, texto: string) {
  const placa = lerPlaca(texto);
  const veiculo = placa && (await dados.listar("veiculos")).find((v) => v.placa === placa);
  return veiculo ? { transportadora: veiculo.transportadora, motorista: veiculo.motorista } : null;
}

export async function registrarEntrada(
  armazenamento: Armazenamento,
  autor: Autor,
  entrada: Entrada,
): Promise<Resultado> {
  const erros: Record<string, string> = {};
  const placa = lerPlaca(entrada.placa ?? "");
  if (!placa) erros.placa = "Digite uma placa válida, como ABC1D23 ou ABC-1234.";
  const pesoBruto = lerPeso(entrada.pesoBruto);
  if ("erro" in pesoBruto) erros.pesoBruto = pesoBruto.erro;
  const textos = { ticket: "", transportadora: "", motorista: "" } as Record<string, string | null>;
  for (const campo of Object.keys(textos)) {
    const lido = lerTexto(entrada[campo], null);
    if ("erro" in lido) erros[campo] = lido.erro;
    else textos[campo] = lido.valor;
  }

  return armazenamento.transacao(async (tx) => {
    const produto = (await tx.listar("produtos")).find((p) => p.id === entrada.produtoId && p.ativo);
    if (!produto) erros.produtoId = "Escolha o produto.";
    const cargas = await tx.listar("cargas");
    const dentro = cargas.find((c) => c.placa === placa && naUnidade(c));
    if (dentro) erros.placa = `Este caminhão já está na unidade, na carga ${dentro.numero}.`;
    const { ticket, transportadora, motorista } = textos;
    const repetido = ticket && cargas.find((c) => c.ticket === ticket && c.status !== "cancelada");
    if (repetido) erros.ticket = `Este ticket já foi usado na carga ${repetido.numero}.`;
    if (Object.keys(erros).length || !placa || !produto || "erro" in pesoBruto) return falha(erros);

    const veiculo = (await tx.listar("veiculos")).find((v) => v.placa === placa);
    if (veiculo) await tx.atualizar("veiculos", veiculo.id, { transportadora, motorista });
    else await tx.inserir("veiculos", { placa, transportadora, motorista });

    const numero = cargas.reduce((maior, c) => Math.max(maior, c.numero), 0) + 1;
    const carga = await tx.inserir("cargas", {
      numero,
      ticket,
      placa,
      transportadora,
      motorista,
      produtoId: produto.id,
      produtoNome: produto.nome,
      pesoBruto: pesoBruto.valor,
      tara: null,
      status: "aguardando_classificacao",
      motivo: null,
      marcos: { entrada: new Date().toISOString() },
      classificacao: null,
      ordemPatio: null,
      tombadorId: null,
      tombadorNome: null,
      checklists: [],
      destinos: [],
      ocorrencias: [],
    });
    const peso = pesoBruto.valor ? `, peso bruto ${escreverQuilos(pesoBruto.valor)}` : "";
    await anotar(tx, autor, carga.id, "Entrada na unidade", produto.nome + peso);
    return { ok: true, mensagem: `Entrada registrada: carga ${numero}, ${escreverPlaca(placa)}.` };
  });
}

export function registrarSaida(armazenamento: Armazenamento, autor: Autor, id: string, entrada: Entrada) {
  return avancar(armazenamento, autor, id, ["descarregada", "recusada"], (carga, _, agora) => {
    const campos = { marcos: { ...carga.marcos, saida: agora } };
    const mensagem = `Saída registrada: ${escreverPlaca(carga.placa)}.`;
    if (carga.status === "recusada") {
      return { campos, evento: "Saída da unidade", detalhe: "Saiu com a carga recusada", mensagem };
    }
    const lidos = { pesoBruto: lerPeso(entrada.pesoBruto), tara: lerPeso(entrada.tara) };
    const erros: Record<string, string> = {};
    if ("erro" in lidos.pesoBruto) erros.pesoBruto = lidos.pesoBruto.erro;
    if ("erro" in lidos.tara) erros.tara = lidos.tara.erro;
    if ("erro" in lidos.pesoBruto || "erro" in lidos.tara) return falha(erros);

    // O bruto só é pedido na saída quando não foi informado na entrada.
    const pesoBruto = carga.pesoBruto ?? lidos.pesoBruto.valor;
    const tara = lidos.tara.valor;
    if (pesoBruto !== null && tara !== null && tara >= pesoBruto) {
      return falha({ tara: `A tara precisa ser menor que o peso bruto, ${escreverQuilos(pesoBruto)}.` });
    }
    const liquido = pesoBruto !== null && tara !== null ? pesoBruto - tara : null;
    return {
      campos: { ...campos, status: "finalizada", pesoBruto, tara },
      evento: "Saída da unidade",
      detalhe: liquido === null ? "Sem peso líquido" : `Peso líquido ${escreverQuilos(liquido)}`,
      mensagem,
    };
  });
}

// ----------------------------------------------------------- Classificação

export function iniciarClassificacao(armazenamento: Armazenamento, autor: Autor, id: string) {
  return avancar(armazenamento, autor, id, ["aguardando_classificacao"], (carga, _, agora) => ({
    campos: { status: "em_classificacao", marcos: { ...carga.marcos, inicioClassificacao: agora } },
    evento: "Início da classificação",
    mensagem: `Classificação iniciada: ${escreverPlaca(carga.placa)}.`,
  }));
}

/** Novas cargas entram no fim da fila. */
async function fimDaFila(tx: Leitura) {
  const ordens = (await tx.listar("cargas")).filter((c) => c.status === "patio").map((c) => c.ordemPatio ?? 0);
  return Math.max(0, ...ordens) + 1;
}

type Decisao = "liberar" | "reter" | "recusar";
const DECISOES: Record<Decisao, { status: StatusCarga; evento: string; mensagem: string }> = {
  liberar: { status: "patio", evento: "Carga liberada para o pátio", mensagem: "Carga liberada para o pátio" },
  reter: { status: "retida", evento: "Carga retida", mensagem: "Carga retida" },
  recusar: { status: "recusada", evento: "Carga recusada", mensagem: "Carga recusada" },
};

async function decidir(carga: Carga, tx: Transacao, agora: string, decisao: Decisao, motivo: string | null) {
  const { status, evento, mensagem } = DECISOES[decisao];
  const liberada = decisao === "liberar";
  return {
    campos: {
      status,
      motivo: liberada ? null : motivo,
      marcos: liberada ? { ...carga.marcos, entradaPatio: agora } : carga.marcos,
      ordemPatio: liberada ? await fimDaFila(tx) : null,
    },
    evento,
    detalhe: motivo,
    mensagem: `${mensagem}: ${escreverPlaca(carga.placa)}.`,
  };
}

const ehDecisao = (d: string | undefined): d is Decisao => d !== undefined && Object.hasOwn(DECISOES, d);

/** Os resultados chegam em campos com o nome "item-<id do item de classificação>". */
export function concluirClassificacao(armazenamento: Armazenamento, autor: Autor, id: string, entrada: Entrada) {
  return avancar(armazenamento, autor, id, ["em_classificacao"], async (carga, tx, agora) => {
    const erros: Record<string, string> = {};
    const itens: ItemMedido[] = [];
    const cadastro = (await tx.listar("itensClassificacao"))
      .filter((i) => i.produtoId === carga.produtoId && i.ativo)
      .sort((a, b) => a.ordem - b.ordem);
    for (const item of cadastro) {
      const valor = lerNumero(entrada[`item-${item.id}`] ?? "");
      if (valor === null) erros[`item-${item.id}`] = "Digite o resultado, por exemplo 13,5.";
      else if (item.unidade === "%" && valor > 100) erros[`item-${item.id}`] = "O percentual vai até 100.";
      else {
        itens.push({
          nome: item.nome,
          unidade: item.unidade,
          limite: item.limite,
          valor,
          foraDoPadrao: item.limite !== null && valor > item.limite,
        });
      }
    }

    const fora = itens.filter((i) => i.foraDoPadrao).map((i) => i.nome);
    const { decisao } = entrada;
    if (!ehDecisao(decisao)) erros.decisao = "Escolha o que fazer com a carga.";
    let exigir: string | null = null;
    if (decisao === "reter" || decisao === "recusar") exigir = "Explique o motivo.";
    else if (fora.length) exigir = `Justifique a liberação. Fora do padrão: ${fora.join(", ")}.`;
    const observacao = lerTexto(entrada.observacao, exigir);
    if ("erro" in observacao) erros.observacao = observacao.erro;
    if (Object.keys(erros).length || !ehDecisao(decisao) || "erro" in observacao) return falha(erros);

    const resumo = itens.map((i) => `${i.nome} ${escreverMedida(i.valor, i.unidade)}`).join(", ");
    await anotar(tx, autor, id, "Classificação concluída", resumo || null);
    const concluida = { ...carga, marcos: { ...carga.marcos, fimClassificacao: agora } };
    const passo = await decidir(concluida, tx, agora, decisao, observacao.valor);
    return {
      ...passo,
      campos: { ...passo.campos, classificacao: { por: autor.nome, itens, observacao: observacao.valor } },
    };
  });
}

export function resolverRetida(armazenamento: Armazenamento, autor: Autor, id: string, entrada: Entrada) {
  return avancar(armazenamento, autor, id, ["retida"], (carga, tx, agora) => {
    const { decisao } = entrada;
    const motivo = lerTexto(entrada.motivo, "Explique o motivo.");
    const erros: Record<string, string> = {};
    if (decisao !== "liberar" && decisao !== "recusar") erros.decisao = "Escolha o que fazer com a carga.";
    if ("erro" in motivo) erros.motivo = motivo.erro;
    if ((decisao !== "liberar" && decisao !== "recusar") || "erro" in motivo) return falha(erros);
    return decidir(carga, tx, agora, decisao, motivo.valor);
  });
}

// ------------------------------------------------------------------- Pátio

export const porOrdem = (a: Carga, b: Carga) => (a.ordemPatio ?? 0) - (b.ordemPatio ?? 0);

export async function filaDoPatio(dados: Leitura): Promise<Carga[]> {
  return (await dados.listar("cargas")).filter((c) => c.status === "patio").sort(porOrdem);
}

async function tombadorDisponivel(tx: Leitura, id: string | undefined): Promise<Tombador | { erro: string }> {
  const tombador = id ? await tx.buscar("tombadores", id) : null;
  if (!tombador?.ativo) return { erro: "Escolha o tombador." };
  if (tombador.situacao !== "operando") return { erro: `${tombador.nome} está em manutenção.` };
  return tombador;
}

export function convocar(armazenamento: Armazenamento, autor: Autor, id: string, entrada: Entrada) {
  return avancar(armazenamento, autor, id, ["patio"], async (carga, tx, agora) => {
    const erros: Record<string, string> = {};
    const tombador = await tombadorDisponivel(tx, entrada.tombadorId);
    if ("erro" in tombador) erros.tombadorId = tombador.erro;

    // Chamar outro produto primeiro é normal; passar à frente do mesmo produto é exceção.
    const passados = (await filaDoPatio(tx)).filter((c) => c.produtoId === carga.produtoId && porOrdem(c, carga) < 0);
    const justificativa = lerTexto(
      entrada.justificativa,
      passados.length ? "Há caminhão do mesmo produto na frente. Explique por que este vai antes." : null,
    );
    if ("erro" in justificativa) erros.justificativa = justificativa.erro;
    if ("erro" in tombador || "erro" in justificativa) return falha(erros);

    if (passados.length) {
      await registrar(tx, autor, {
        acao: "alterou",
        entidade: "Fila do pátio",
        registroId: id,
        registroNome: nomeDa(carga),
        mudancas: [
          { campo: "Ordem", antes: "Na sua vez", depois: `Convocada antes de ${passados.length} do mesmo produto` },
          { campo: "Justificativa", antes: "", depois: justificativa.valor ?? "" },
        ],
      });
    }
    return {
      campos: {
        status: "convocado",
        tombadorId: tombador.id,
        tombadorNome: tombador.nome,
        marcos: { ...carga.marcos, convocacao: agora },
      },
      evento: `Convocado para ${tombador.nome}`,
      detalhe: passados.length ? justificativa.valor : null,
      mensagem: `${escreverPlaca(carga.placa)} convocado para ${tombador.nome}.`,
    };
  });
}

export function moverNaFila(armazenamento: Armazenamento, autor: Autor, id: string, entrada: Entrada) {
  return avancar(armazenamento, autor, id, ["patio"], async (carga, tx) => {
    const fila = await filaDoPatio(tx);
    const atual = fila.findIndex((c) => c.id === id) + 1;
    const nova = lerNumero(entrada.posicao ?? "");
    const erros: Record<string, string> = {};
    if (nova === null || !Number.isInteger(nova) || nova < 1 || nova > fila.length) {
      erros.posicao = `Digite uma posição de 1 a ${fila.length}.`;
    } else if (nova === atual) erros.posicao = "O caminhão já está nesta posição.";
    const justificativa = lerTexto(entrada.justificativa, "Explique o motivo da mudança.");
    if ("erro" in justificativa) erros.justificativa = justificativa.erro;
    if (Object.keys(erros).length || nova === null || "erro" in justificativa) return falha(erros);

    const reordenada = fila.filter((c) => c.id !== id);
    reordenada.splice(nova - 1, 0, carga);
    for (const [i, c] of reordenada.entries()) await tx.atualizar("cargas", c.id, { ordemPatio: i + 1 });
    await registrar(tx, autor, {
      acao: "alterou",
      entidade: "Fila do pátio",
      registroId: id,
      registroNome: nomeDa(carga),
      mudancas: [
        { campo: "Posição", antes: String(atual), depois: String(nova) },
        { campo: "Justificativa", antes: "", depois: justificativa.valor ?? "" },
      ],
    });
    return {
      campos: { ordemPatio: nova },
      evento: `Mudou da posição ${atual} para a ${nova} na fila`,
      detalhe: justificativa.valor,
      mensagem: `${escreverPlaca(carga.placa)} agora está na posição ${nova}.`,
    };
  });
}

export function registrarSaidaDoPatio(armazenamento: Armazenamento, autor: Autor, id: string) {
  return avancar(armazenamento, autor, id, ["convocado"], (carga, _, agora) => ({
    campos: { status: "encaminhado", marcos: { ...carga.marcos, saidaPatio: agora } },
    evento: "Saída do pátio",
    detalhe: `A caminho de ${carga.tombadorNome}`,
    mensagem: `${escreverPlaca(carga.placa)} a caminho de ${carga.tombadorNome}.`,
  }));
}

export function redirecionar(armazenamento: Armazenamento, autor: Autor, id: string, entrada: Entrada) {
  return avancar(armazenamento, autor, id, ["convocado", "encaminhado", "no_tombador"], async (carga, tx) => {
    const erros: Record<string, string> = {};
    const tombador = await tombadorDisponivel(tx, entrada.tombadorId);
    if ("erro" in tombador) erros.tombadorId = tombador.erro;
    else if (tombador.id === carga.tombadorId) erros.tombadorId = "O caminhão já está neste tombador.";
    const justificativa = lerTexto(entrada.justificativa, "Explique o motivo da mudança.");
    if ("erro" in justificativa) erros.justificativa = justificativa.erro;
    if (Object.keys(erros).length || "erro" in tombador || "erro" in justificativa) return falha(erros);

    await registrar(tx, autor, {
      acao: "alterou",
      entidade: ENTIDADE,
      registroId: id,
      registroNome: nomeDa(carga),
      mudancas: [
        { campo: "Tombador", antes: carga.tombadorNome ?? "", depois: tombador.nome },
        { campo: "Justificativa", antes: "", depois: justificativa.valor ?? "" },
      ],
    });
    return {
      campos: {
        tombadorId: tombador.id,
        tombadorNome: tombador.nome,
        status: carga.status === "no_tombador" ? "encaminhado" : carga.status,
        marcos: { ...carga.marcos, chegadaTombador: undefined },
      },
      evento: `Redirecionado de ${carga.tombadorNome} para ${tombador.nome}`,
      detalhe: justificativa.valor,
      mensagem: `${escreverPlaca(carga.placa)} redirecionado para ${tombador.nome}.`,
    };
  });
}

/** Quem não se apresentou volta para a frente da fila, porque já era a vez dele. */
export function devolverAoPatio(armazenamento: Armazenamento, autor: Autor, id: string, entrada: Entrada) {
  return avancar(armazenamento, autor, id, ["convocado", "encaminhado", "no_tombador"], async (carga, tx) => {
    const motivo = lerTexto(entrada.justificativa, "Explique o motivo.");
    if ("erro" in motivo) return falha({ justificativa: motivo.erro });
    const [primeiro] = await filaDoPatio(tx);
    return {
      campos: {
        status: "patio",
        tombadorId: null,
        tombadorNome: null,
        ordemPatio: (primeiro?.ordemPatio ?? 1) - 1,
        marcos: { ...carga.marcos, convocacao: undefined, saidaPatio: undefined, chegadaTombador: undefined },
      },
      evento: "Devolvido para a fila do pátio",
      detalhe: motivo.valor,
      mensagem: `${escreverPlaca(carga.placa)} voltou para o início da fila.`,
    };
  });
}

// --------------------------------------------------------------- Tombadores

export function registrarChegada(armazenamento: Armazenamento, autor: Autor, id: string) {
  return avancar(armazenamento, autor, id, ["convocado", "encaminhado"], (carga, _, agora) => ({
    campos: {
      status: "no_tombador",
      // Se o pátio não registrou a saída, ela é considerada na chegada.
      marcos: { ...carga.marcos, saidaPatio: carga.marcos.saidaPatio ?? agora, chegadaTombador: agora },
    },
    evento: `Chegada em ${carga.tombadorNome}`,
    mensagem: `${escreverPlaca(carga.placa)} chegou em ${carga.tombadorNome}.`,
  }));
}

/** As respostas chegam em "resposta-<id>" e "observacao-<id>", uma dupla por pergunta ativa. */
export function salvarChecklist(armazenamento: Armazenamento, autor: Autor, id: string, entrada: Entrada) {
  return avancar(armazenamento, autor, id, ["no_tombador"], async (carga, tx, agora) => {
    const perguntas = (await tx.listar("itensChecklist")).filter((i) => i.ativo).sort((a, b) => a.ordem - b.ordem);
    const erros: Record<string, string> = {};
    const respostas = perguntas.map((p): RespostaChecklist => {
      const bruta = entrada[`resposta-${p.id}`];
      const resposta = bruta === "conforme" || bruta === "nao_conforme" ? bruta : null;
      if (!resposta && p.obrigatorio) erros[`resposta-${p.id}`] = "Responda esta pergunta.";
      const observacao = lerTexto(
        entrada[`observacao-${p.id}`],
        resposta === "nao_conforme" ? "Descreva o problema encontrado." : null,
      );
      if ("erro" in observacao) erros[`observacao-${p.id}`] = observacao.erro;
      return {
        pergunta: p.nome,
        obrigatorio: p.obrigatorio,
        resposta,
        observacao: "valor" in observacao ? observacao.valor : null,
      };
    });
    if (Object.keys(erros).length) return falha(erros);

    const problemas = respostas.filter((r) => r.resposta === "nao_conforme");
    const aprovado = !problemas.some((r) => r.obrigatorio);
    const checklist: Checklist = {
      em: agora,
      por: autor.nome,
      tombador: carga.tombadorNome ?? "",
      aprovado,
      respostas,
    };
    return {
      campos: { checklists: [...carga.checklists, checklist] },
      evento: aprovado ? "Checklist aprovado" : "Checklist com pendência",
      detalhe: problemas.map((r) => `${r.pergunta}: ${r.observacao}`).join("; ") || null,
      mensagem: aprovado
        ? "Checklist aprovado. A descarga já pode começar."
        : "Checklist salvo com pendência. Resolva e refaça o checklist para liberar a descarga.",
    };
  });
}

export function iniciarDescarga(armazenamento: Armazenamento, autor: Autor, id: string) {
  return avancar(armazenamento, autor, id, ["no_tombador"], async (carga, tx, agora) => {
    if (!checklistAprovado(carga)) return falha({}, "Faça o checklist antes de iniciar a descarga.");
    const tombador = await tombadorDisponivel(tx, carga.tombadorId ?? undefined);
    if ("erro" in tombador) return falha({}, `${carga.tombadorNome} não está operando. Redirecione o caminhão.`);
    const parada = paradaAbertaEm(await tx.listar("paradas"), tombador.id);
    if (parada) return falha({}, `${tombador.nome} está parado: ${parada.motivoNome}. Encerre a parada antes.`);
    const ocupado = (await tx.listar("cargas")).find((c) => c.status === "em_descarga" && c.tombadorId === tombador.id);
    if (ocupado) return falha({}, `${tombador.nome} ainda está descarregando ${escreverPlaca(ocupado.placa)}.`);
    return {
      campos: { status: "em_descarga", marcos: { ...carga.marcos, inicioDescarga: agora } },
      evento: "Início da descarga",
      detalhe: tombador.nome,
      mensagem: `Descarga iniciada: ${escreverPlaca(carga.placa)}.`,
    };
  });
}

/**
 * Os destinos chegam em "silo-0" e "percentual-0", "silo-1" e "percentual-1"...
 * Com um silo só, o percentual é dispensado.
 */
async function lerDestinos(
  tx: Leitura,
  carga: Carga,
  entrada: Entrada,
): Promise<{ destinos: Destino[] } | { erros: Record<string, string> }> {
  const silos = await tx.listar("silos");
  const indices = Object.keys(entrada)
    .filter((k) => /^silo-\d+$/.test(k))
    .map((k) => Number(k.slice(5)))
    .sort((a, b) => a - b);
  const erros: Record<string, string> = {};
  const destinos: Destino[] = [];

  for (const i of indices) {
    const silo = silos.find((s) => s.id === entrada[`silo-${i}`] && s.ativo);
    if (!silo) erros[`silo-${i}`] = "Escolha o silo.";
    else if (silo.situacao !== "operando") erros[`silo-${i}`] = `${silo.nome} está em manutenção.`;
    else if (silo.produtoId && silo.produtoId !== carga.produtoId) {
      erros[`silo-${i}`] = `${silo.nome} não recebe ${carga.produtoNome}.`;
    } else if (destinos.some((d) => d.siloId === silo.id)) erros[`silo-${i}`] = "Este silo já está na lista.";

    const percentual = indices.length === 1 ? 100 : lerNumero(entrada[`percentual-${i}`] ?? "");
    if (percentual === null || percentual <= 0 || percentual > 100) {
      erros[`percentual-${i}`] = "Digite o percentual.";
    } else if (silo) destinos.push({ siloId: silo.id, siloNome: silo.nome, percentual });
  }
  if (!indices.length) erros["silo-0"] = "Escolha o silo.";
  if (Object.keys(erros).length) return { erros };

  const soma = destinos.reduce((s, d) => s + d.percentual, 0);
  if (Math.abs(soma - 100) > 0.001) {
    return { erros: { destinos: `Os percentuais somam ${escreverNumero(soma)}%. Precisam somar 100%.` } };
  }
  return { destinos };
}

const escreverDestinos = (destinos: Destino[]) =>
  destinos.map((d) => (destinos.length === 1 ? d.siloNome : `${d.siloNome} ${escreverNumero(d.percentual)}%`)).join(", ");

export function finalizarDescarga(armazenamento: Armazenamento, autor: Autor, id: string, entrada: Entrada) {
  return avancar(armazenamento, autor, id, ["em_descarga"], async (carga, tx, agora) => {
    const lidos = await lerDestinos(tx, carga, entrada);
    if ("erros" in lidos) return falha(lidos.erros);
    return {
      campos: {
        status: "descarregada",
        destinos: lidos.destinos,
        marcos: { ...carga.marcos, fimDescarga: agora },
      },
      evento: "Fim da descarga",
      detalhe: `Destino: ${escreverDestinos(lidos.destinos)}`,
      mensagem: `Descarga concluída: ${escreverPlaca(carga.placa)}, ${escreverDestinos(lidos.destinos)}.`,
    };
  });
}

// ---------------------------------------------------------------- Exceções

/** Vale também depois da saída: o erro pode ser descoberto no dia seguinte. */
export function corrigirDestino(
  armazenamento: Armazenamento,
  autor: Autor,
  id: string,
  entrada: Entrada,
): Promise<Resultado> {
  return armazenamento.transacao(async (tx) => {
    const carga = await tx.buscar("cargas", id);
    if (!carga?.destinos.length) return falha({}, "Esta carga ainda não tem destino registrado.");
    const lidos = await lerDestinos(tx, carga, entrada);
    const justificativa = lerTexto(entrada.justificativa, "Explique o motivo da correção.");
    const erros = {
      ...("erros" in lidos ? lidos.erros : {}),
      ...("erro" in justificativa ? { justificativa: justificativa.erro } : {}),
    };
    if ("erros" in lidos || "erro" in justificativa) return falha(erros);

    const [antes, depois] = [escreverDestinos(carga.destinos), escreverDestinos(lidos.destinos)];
    if (antes === depois) return falha({ "silo-0": "O destino é o mesmo que já está registrado." });
    await tx.atualizar("cargas", id, { destinos: lidos.destinos });
    await anotar(tx, autor, id, `Destino corrigido de ${antes} para ${depois}`, justificativa.valor);
    await registrar(tx, autor, {
      acao: "alterou",
      entidade: ENTIDADE,
      registroId: id,
      registroNome: nomeDa(carga),
      mudancas: [
        { campo: "Destino", antes, depois },
        { campo: "Justificativa", antes: "", depois: justificativa.valor ?? "" },
      ],
    });
    return { ok: true, mensagem: `Destino corrigido para ${depois}.` };
  });
}

export const CANCELAVEIS: StatusCarga[] = [
  "aguardando_classificacao",
  "em_classificacao",
  "retida",
  "patio",
  "convocado",
  "encaminhado",
  "no_tombador",
];

export function cancelarCarga(armazenamento: Armazenamento, autor: Autor, id: string, entrada: Entrada) {
  return avancar(armazenamento, autor, id, CANCELAVEIS, async (carga, tx) => {
    const motivo = lerTexto(entrada.motivo, "Explique o motivo do cancelamento.");
    if ("erro" in motivo) return falha({ motivo: motivo.erro });
    await registrar(tx, autor, {
      acao: "cancelou",
      entidade: ENTIDADE,
      registroId: id,
      registroNome: nomeDa(carga),
      mudancas: [{ campo: "Justificativa", antes: "", depois: motivo.valor ?? "" }],
    });
    return {
      campos: { status: "cancelada", motivo: motivo.valor, ordemPatio: null },
      evento: "Carga cancelada",
      detalhe: motivo.valor,
      mensagem: `Carga ${carga.numero} cancelada.`,
    };
  });
}

export function registrarOcorrencia(
  armazenamento: Armazenamento,
  autor: Autor,
  id: string,
  entrada: Entrada,
): Promise<Resultado> {
  return armazenamento.transacao(async (tx) => {
    const texto = lerTexto(entrada.texto, "Descreva a ocorrência.");
    if ("erro" in texto) return falha({ texto: texto.erro });
    const carga = await tx.buscar("cargas", id);
    if (!carga) return falha({}, "Esta carga não existe.");
    const nova = { em: new Date().toISOString(), por: autor.nome, texto: texto.valor ?? "" };
    await tx.atualizar("cargas", id, { ocorrencias: [...carga.ocorrencias, nova] });
    await anotar(tx, autor, id, "Ocorrência", nova.texto);
    return { ok: true, mensagem: "Ocorrência registrada." };
  });
}
