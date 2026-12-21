"use server";

import { refresh } from "next/cache";
import { exigirPermissao } from "@/lib/acesso/atual";
import { armazenamento } from "@/lib/dados";
import { entradaDe } from "@/lib/formulario";
import { corrigirParada, encerrarParada, registrarParada } from "@/lib/paradas/servico";
import type { Resultado } from "@/lib/resultado";

export async function acaoRegistrarParada(_: Resultado | null, dados: FormData) {
  const autor = await exigirPermissao("paradas.registrar");
  const resultado = await registrarParada(armazenamento, autor, entradaDe(dados));
  refresh();
  return resultado;
}

export async function acaoEncerrarParada(id: string, _: Resultado | null, dados: FormData) {
  const autor = await exigirPermissao("paradas.registrar");
  const resultado = await encerrarParada(armazenamento, autor, id, entradaDe(dados));
  refresh();
  return resultado;
}

export async function acaoCorrigirParada(id: string, _: Resultado | null, dados: FormData) {
  const autor = await exigirPermissao("excecoes.autorizar");
  const resultado = await corrigirParada(armazenamento, autor, id, entradaDe(dados));
  refresh();
  return resultado;
}
