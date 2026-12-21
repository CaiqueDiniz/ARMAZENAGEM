import { escreverDataHora } from "../datas";
import { escreverMinutos, escreverNumero } from "../texto";
import type { Celula, Formato } from "./tipos";

/** Escreve um valor para leitura, na prévia da tela e no PDF. */
export function escreverCelula(valor: Celula, formato: Formato): string {
  if (valor === null || valor === "") return "";
  if (typeof valor === "string") return formato === "dataHora" ? escreverDataHora(valor) : valor;
  if (formato === "minutos") return escreverMinutos(valor);
  if (formato === "quilos") return valor.toLocaleString("pt-BR");
  // Número de carga e contagem, sem ponto de milhar.
  return formato === "inteiro" ? String(valor) : escreverNumero(valor);
}

export const tituloNaTela = (titulo: string, formato: Formato) => (formato === "quilos" ? `${titulo} (kg)` : titulo);
export const alinhaDireita = (formato: Formato) => formato !== "texto" && formato !== "dataHora";
