import type { Armazenamento, Carga, LocalParada, Parada, Transacao } from "../dados/tipos";
import { comparar, registrar, type Autor } from "../auditoria";
import { anotar, type Entrada } from "../cargas/servico";
import { escreverDataHora, lerDataHora } from "../datas";
import { lerTexto } from "../formulario";
import { falha, type Resultado } from "../resultado";
import { codigoDo, listarLocais } from "./locais";

const ENTIDADE = "Paradas";
/** Os campos não têm segundos, então horários no mesmo minuto não são conflito. */
const FOLGA_MS = 60000;

type Lido = { valor: string | null } | { erro: string };

function lerMomento(bruto: string | undefined): Lido {
  if (!bruto) return { valor: null };
  const data = lerDataHora(bruto);
  if (!data) return { erro: "Digite a data e a hora." };
  if (data.getTime() > Date.now()) return { erro: "Este horário ainda não chegou." };
  return { valor: data.toISOString() };
}

/** Garante que o fim não fique antes do início por causa dos segundos. */
function ajustarFim(inicio: string, fim: string): Lido {
  const diferenca = Date.parse(fim) - Date.parse(inicio);
  if (diferenca >= 0) return { valor: fim };
  if (diferenca > -FOLGA_MS) return { valor: inicio };
  return { erro: `O fim precisa ser depois do início, ${escreverDataHora(inicio)}.` };
}

const fimDe = (p: Pick<Parada, "fim">) => (p.fim ? Date.parse(p.fim) : Infinity);

/** O mesmo local não pode ter duas paradas no mesmo horário, ou o tempo contaria em dobro. */
async function conflito(tx: Transacao, local: LocalParada, inicio: string, fim: string | null, id?: string) {
  const outra = (await tx.listar("paradas")).find(
    (p) =>
      p.id !== id &&
      codigoDo(p.local) === codigoDo(local) &&
      Math.min(fimDe(p), fimDe({ fim })) - Math.max(Date.parse(p.inicio), Date.parse(inicio)) > FOLGA_MS,
  );
  if (!outra) return null;
  const quando = outra.fim
    ? `de ${escreverDataHora(outra.inicio)} a ${escreverDataHora(outra.fim)}`
    : `desde ${escreverDataHora(outra.inicio)}, ainda aberta`;
  return `${local.nome} já tem uma parada neste horário: ${outra.motivoNome}, ${quando}.`;
}

/** A carga que estava descarregando no tombador quando ele parou. */
async function cargaAfetada(tx: Transacao, local: LocalParada, inicio: string): Promise<Carga | null> {
  if (local.tipo !== "tombador") return null;
  const momento = Date.parse(inicio) + FOLGA_MS;
  return (
    (await tx.listar("cargas")).find((c) => {
      const { inicioDescarga, fimDescarga } = c.marcos;
      return (
        c.tombadorId === local.id &&
        inicioDescarga &&
        Date.parse(inicioDescarga) <= momento &&
        (!fimDescarga || fimDescarga > inicio)
      );
    }) ?? null
  );
}

export async function registrarParada(
  armazenamento: Armazenamento,
  autor: Autor,
  entrada: Entrada,
): Promise<Resultado> {
  return armazenamento.transacao(async (tx) => {
    const erros: Record<string, string> = {};
    const locais = (await listarLocais(tx)).flatMap((g) => g.locais);
    const local = locais.find((l) => codigoDo(l) === entrada.local);
    if (!local) erros.local = "Escolha o que parou.";
    const motivo = (await tx.listar("motivosParada")).find((m) => m.id === entrada.motivoId && m.ativo);
    if (!motivo) erros.motivoId = "Escolha o motivo.";
    const observacao = lerTexto(entrada.observacao, null);
    if ("erro" in observacao) erros.observacao = observacao.erro;

    const lido = lerMomento(entrada.inicio);
    if ("erro" in lido) erros.inicio = lido.erro;
    const inicio = ("valor" in lido && lido.valor) || new Date().toISOString();
    let fim = lerMomento(entrada.fim);
    if ("valor" in fim && fim.valor) {
      fim = entrada.inicio ? ajustarFim(inicio, fim.valor) : { erro: "Para informar o fim, informe também o início." };
    }
    if ("erro" in fim) erros.fim = fim.erro;
    if (!local || !motivo || "erro" in observacao || "erro" in fim || erros.inicio) return falha(erros);

    const repetida = await conflito(tx, local, inicio, fim.valor);
    if (repetida) return falha({}, repetida);

    const carga = await cargaAfetada(tx, local, inicio);
    await tx.inserir("paradas", {
      motivoId: motivo.id,
      motivoNome: motivo.nome,
      natureza: motivo.natureza,
      local,
      cargaId: carga?.id ?? null,
      cargaPlaca: carga?.placa ?? null,
      inicio,
      fim: fim.valor,
      observacao: observacao.valor,
      abertaPor: autor.nome,
      encerradaPor: fim.valor ? autor.nome : null,
    });
    if (carga) await anotar(tx, autor, carga.id, `${local.nome} parou durante a descarga`, motivo.nome);
    return {
      ok: true,
      mensagem: fim.valor ? `Parada registrada: ${local.nome}.` : `Parada aberta: ${local.nome}, ${motivo.nome.toLowerCase()}.`,
    };
  });
}

export async function encerrarParada(
  armazenamento: Armazenamento,
  autor: Autor,
  id: string,
  entrada: Entrada,
): Promise<Resultado> {
  return armazenamento.transacao(async (tx) => {
    const parada = await tx.buscar("paradas", id);
    if (!parada) return falha({}, "Esta parada não existe.");
    if (parada.fim) return falha({}, `Esta parada já foi encerrada por ${parada.encerradaPor}.`);
    const lido = lerMomento(entrada.fim);
    const fim =
      "erro" in lido ? lido : ajustarFim(parada.inicio, lido.valor ?? new Date().toISOString());
    const observacao = lerTexto(entrada.observacao, null);
    if ("erro" in fim || "erro" in observacao) {
      return falha({
        ...("erro" in fim ? { fim: fim.erro } : {}),
        ...("erro" in observacao ? { observacao: observacao.erro } : {}),
      });
    }
    await tx.atualizar("paradas", id, {
      fim: fim.valor,
      encerradaPor: autor.nome,
      observacao: [parada.observacao, observacao.valor].filter(Boolean).join(" ") || null,
    });
    if (parada.cargaId) await anotar(tx, autor, parada.cargaId, `Fim da parada de ${parada.local.nome}`, observacao.valor);
    return { ok: true, mensagem: `Parada encerrada: ${parada.local.nome}.` };
  });
}

/** O campo não mostra os segundos: se o minuto é o mesmo, fica o horário original. */
const manter = (novo: string, antigo: string | null) =>
  antigo && escreverDataHora(novo) === escreverDataHora(antigo) ? antigo : novo;

const legivel = (p: Pick<Parada, "motivoNome" | "inicio" | "fim">) => ({
  Motivo: p.motivoNome,
  Início: escreverDataHora(p.inicio),
  Fim: p.fim ? escreverDataHora(p.fim) : "Ainda aberta",
});

/** Motivo e horários errados distorcem os indicadores, então podem ser corrigidos, com auditoria. */
export async function corrigirParada(
  armazenamento: Armazenamento,
  autor: Autor,
  id: string,
  entrada: Entrada,
): Promise<Resultado> {
  return armazenamento.transacao(async (tx) => {
    const parada = await tx.buscar("paradas", id);
    if (!parada) return falha({}, "Esta parada não existe.");
    const erros: Record<string, string> = {};
    const motivo = (await tx.listar("motivosParada")).find(
      (m) => m.id === entrada.motivoId && (m.ativo || m.id === parada.motivoId),
    );
    if (!motivo) erros.motivoId = "Escolha o motivo.";
    const inicio = lerMomento(entrada.inicio);
    if ("erro" in inicio) erros.inicio = inicio.erro;
    else if (!inicio.valor) erros.inicio = "Digite a data e a hora.";
    let fim = lerMomento(entrada.fim);
    if ("valor" in fim && !fim.valor && parada.fim) fim = { erro: "Digite a data e a hora." };
    if ("valor" in fim && fim.valor && "valor" in inicio && inicio.valor) fim = ajustarFim(inicio.valor, fim.valor);
    if ("erro" in fim) erros.fim = fim.erro;
    const justificativa = lerTexto(entrada.justificativa, "Explique o motivo da correção.");
    if ("erro" in justificativa) erros.justificativa = justificativa.erro;
    if (!motivo || "erro" in inicio || !inicio.valor || "erro" in fim || "erro" in justificativa) return falha(erros);

    const campos = {
      motivoId: motivo.id,
      motivoNome: motivo.nome,
      natureza: motivo.natureza,
      inicio: manter(inicio.valor, parada.inicio),
      fim: fim.valor && manter(fim.valor, parada.fim),
    };
    const mudancas = comparar(legivel(parada), legivel(campos));
    if (!mudancas.length) return falha({}, "Nada foi alterado.");
    const repetida = await conflito(tx, parada.local, campos.inicio, campos.fim, id);
    if (repetida) return falha({}, repetida);

    const carga = await cargaAfetada(tx, parada.local, campos.inicio);
    await tx.atualizar("paradas", id, {
      ...campos,
      cargaId: carga?.id ?? null,
      cargaPlaca: carga?.placa ?? null,
      encerradaPor: campos.fim ? (parada.encerradaPor ?? autor.nome) : null,
    });
    await registrar(tx, autor, {
      acao: "alterou",
      entidade: ENTIDADE,
      registroId: id,
      registroNome: `Parada de ${parada.local.nome}`,
      mudancas: [...mudancas, { campo: "Justificativa", antes: "", depois: justificativa.valor ?? "" }],
    });
    return { ok: true, mensagem: "Parada corrigida." };
  });
}
