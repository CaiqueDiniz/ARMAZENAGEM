import { createHash } from "node:crypto";
import { lerLimites, type ChaveLimite } from "./cadastros/alertas";
import { esperaAtual, minutosEntre, naUnidade } from "./cargas/etapas";
import { armazenamento } from "./dados";
import type { Carga, Leitura, LimitesAlerta, Parada, Turno } from "./dados/tipos";
import { horaDaUnidade, turnoDoHorario } from "./datas";
import { paradasAbertas } from "./paradas/consulta";
import { escreverPlaca } from "./texto";

export type Alerta = {
  /** Identifica o alerta enquanto ele durar. */
  chave: string;
  texto: string;
  detalhe: string;
  desde: string;
  limite: number;
  href: string;
  placa: string | null;
};

const TEXTOS: Record<Exclude<ChaveLimite, "parada">, string> = {
  classificacao: "demora na classificação",
  patio: "espera demais no pátio",
  esperaTombador: "espera demais no tombador",
  descarga: "demora na descarga",
  permanencia: "está há tempo demais na unidade",
};

type Situacao = { cargas: Carga[]; paradas: Parada[]; limites: LimitesAlerta };

/** O que passou do limite de tempo, do atraso maior para o menor. Cada caminhão aparece uma vez só. */
export function calcularAlertas({ cargas, paradas, limites }: Situacao, agora = new Date()): Alerta[] {
  const passou = (desde: string, limite: number) => minutosEntre(desde, agora.toISOString()) > limite;
  const alertas: Alerta[] = [];

  for (const carga of cargas) {
    if (!naUnidade(carga)) continue;
    const etapa = esperaAtual(carga, limites);
    const naEtapa = etapa?.etapa && etapa.limite !== null && passou(etapa.desde, etapa.limite);
    const tipo = naEtapa ? etapa.etapa : "permanencia";
    const desde = naEtapa ? etapa.desde : carga.marcos.entrada;
    if (!tipo || tipo === "parada" || !passou(desde, limites[tipo])) continue;
    alertas.push({
      chave: `${carga.id}-${tipo}`,
      texto: `${escreverPlaca(carga.placa)} ${TEXTOS[tipo]}`,
      detalhe: [carga.produtoNome, `carga ${carga.numero}`, carga.tombadorNome].filter(Boolean).join(", "),
      desde,
      limite: limites[tipo],
      href: `/cargas/${carga.id}`,
      placa: carga.placa,
    });
  }

  for (const p of paradas) {
    // Parada programada tem a duração que precisar.
    if (p.fim || p.natureza === "programada" || !passou(p.inicio, limites.parada)) continue;
    alertas.push({
      chave: `${p.id}-parada`,
      texto: `Parada longa: ${p.local.nome}`,
      detalhe: p.motivoNome,
      desde: p.inicio,
      limite: limites.parada,
      href: "/paradas",
      placa: null,
    });
  }

  const atraso = (a: Alerta) => agora.getTime() - Date.parse(a.desde) - a.limite * 60000;
  return alertas.sort((a, b) => atraso(b) - atraso(a));
}

async function lerSituacao(dados: Leitura): Promise<Situacao & { turnos: Turno[] }> {
  const [cargas, paradas, limites, turnos] = await Promise.all([
    dados.listar("cargas"),
    paradasAbertas(dados),
    lerLimites(dados),
    dados.listar("turnos"),
  ]);
  return { cargas: cargas.filter(naUnidade), paradas, limites, turnos };
}

// Cada tela aberta pergunta a cada poucos segundos, e os dados só mudam quando alguém grava.
let memoria: { versao: string; situacao: ReturnType<typeof lerSituacao> } | null = null;

export async function situacaoDasTelas() {
  const versao = await armazenamento.versao();
  if (memoria?.versao !== versao) {
    const situacao = lerSituacao(armazenamento);
    memoria = { versao, situacao };
    situacao.catch(() => (memoria = null));
  }
  const situacao = await memoria.situacao;
  const alertas = calcularAlertas(situacao);
  const turno = turnoDoHorario(situacao.turnos, horaDaUnidade(new Date()));
  // Alertas e turno mudam com o relógio, sem gravação, e as telas também precisam saber.
  const assinatura = [versao, turno?.id, ...alertas.map((a) => a.chave)].join("|");
  return { versao: createHash("sha1").update(assinatura).digest("base64url"), alertas, turno };
}
