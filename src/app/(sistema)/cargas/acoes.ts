"use server";

import { refresh } from "next/cache";
import { exigirPermissao } from "@/lib/acesso/atual";
import type { Permissao } from "@/lib/acesso/permissoes";
import type { Autor } from "@/lib/auditoria";
import * as cargas from "@/lib/cargas/servico";
import { armazenamento } from "@/lib/dados";
import type { Armazenamento } from "@/lib/dados/tipos";
import { entradaDe } from "@/lib/formulario";
import type { Resultado } from "@/lib/resultado";

type Servico = (dados: Armazenamento, autor: Autor, id: string, entrada: cargas.Entrada) => Promise<Resultado>;

async function executar(permissao: Permissao, servico: Servico, id: string, dados: FormData) {
  const autor = await exigirPermissao(permissao);
  const resultado = await servico(armazenamento, autor, id, entradaDe(dados));
  // Atualiza também quando falha: o motivo costuma ser a tela estar desatualizada.
  refresh();
  return resultado;
}

type Anterior = Resultado | null;

export async function acaoBuscarVeiculo(placa: string) {
  await exigirPermissao("portaria.operar");
  return cargas.buscarVeiculo(armazenamento, String(placa));
}

export async function acaoRegistrarEntrada(_: Anterior, dados: FormData): Promise<Resultado> {
  return executar("portaria.operar", (a, autor, _id, e) => cargas.registrarEntrada(a, autor, e), "", dados);
}

export async function acaoRegistrarSaida(id: string, _: Anterior, dados: FormData) {
  return executar("portaria.operar", cargas.registrarSaida, id, dados);
}

export async function acaoIniciarClassificacao(id: string, _: Anterior, dados: FormData) {
  return executar("classificacao.operar", cargas.iniciarClassificacao, id, dados);
}

export async function acaoConcluirClassificacao(id: string, _: Anterior, dados: FormData) {
  return executar("classificacao.operar", cargas.concluirClassificacao, id, dados);
}

export async function acaoResolverRetida(id: string, _: Anterior, dados: FormData) {
  return executar("classificacao.operar", cargas.resolverRetida, id, dados);
}

export async function acaoConvocar(id: string, _: Anterior, dados: FormData) {
  return executar("patio.operar", cargas.convocar, id, dados);
}

export async function acaoMoverNaFila(id: string, _: Anterior, dados: FormData) {
  return executar("patio.operar", cargas.moverNaFila, id, dados);
}

export async function acaoRegistrarSaidaDoPatio(id: string, _: Anterior, dados: FormData) {
  return executar("patio.operar", cargas.registrarSaidaDoPatio, id, dados);
}

export async function acaoRedirecionar(id: string, _: Anterior, dados: FormData) {
  return executar("patio.operar", cargas.redirecionar, id, dados);
}

export async function acaoDevolverAoPatio(id: string, _: Anterior, dados: FormData) {
  return executar("patio.operar", cargas.devolverAoPatio, id, dados);
}

export async function acaoRegistrarChegada(id: string, _: Anterior, dados: FormData) {
  return executar("tombador.operar", cargas.registrarChegada, id, dados);
}

export async function acaoSalvarChecklist(id: string, _: Anterior, dados: FormData) {
  return executar("tombador.operar", cargas.salvarChecklist, id, dados);
}

export async function acaoIniciarDescarga(id: string, _: Anterior, dados: FormData) {
  return executar("tombador.operar", cargas.iniciarDescarga, id, dados);
}

export async function acaoFinalizarDescarga(id: string, _: Anterior, dados: FormData) {
  return executar("tombador.operar", cargas.finalizarDescarga, id, dados);
}

export async function acaoCorrigirDestino(id: string, _: Anterior, dados: FormData) {
  return executar("excecoes.autorizar", cargas.corrigirDestino, id, dados);
}

export async function acaoCancelarCarga(id: string, _: Anterior, dados: FormData) {
  return executar("excecoes.autorizar", cargas.cancelarCarga, id, dados);
}

export async function acaoRegistrarOcorrencia(id: string, _: Anterior, dados: FormData) {
  return executar("ocorrencias.registrar", cargas.registrarOcorrencia, id, dados);
}
