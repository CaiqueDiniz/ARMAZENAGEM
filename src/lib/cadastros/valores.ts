import type { Cadastro, Produto } from "../dados/tipos";
import { escreverNumero, lerNumero, limpar } from "../texto";
import type { Campo } from "./definicoes";

export type Valor = string | number | boolean | null;
export type RegistroCadastro = Cadastro & Record<string, Valor>;
export type Entrada = Record<string, string | undefined>;

type ProdutoResumo = Pick<Produto, "id" | "nome">;

export function lerCampo(
  campo: Campo,
  bruto: string | undefined,
  produtos: ProdutoResumo[],
): { valor: Valor } | { erro: string } {
  if (campo.tipo === "simNao") return { valor: bruto === "on" };

  const texto = limpar(bruto);
  if (!texto) return campo.opcional ? { valor: null } : { erro: `Preencha o campo ${campo.rotulo.toLowerCase()}.` };

  switch (campo.tipo) {
    case "texto":
      return texto.length > campo.limite ? { erro: `Use no máximo ${campo.limite} caracteres.` } : { valor: texto };
    case "numero": {
      const n = lerNumero(texto);
      if (n === null) return { erro: "Digite um número, por exemplo 14,5." };
      if (campo.inteiro && !Number.isInteger(n)) return { erro: "Digite um número inteiro." };
      if (n < campo.min || n > campo.max) {
        return { erro: `Digite um valor entre ${escreverNumero(campo.min)} e ${escreverNumero(campo.max)}.` };
      }
      return { valor: n };
    }
    case "opcao":
      return campo.opcoes.some((o) => o.valor === texto) ? { valor: texto } : { erro: "Escolha uma das opções." };
    case "hora":
      return /^([01]\d|2[0-3]):[0-5]\d$/.test(texto) ? { valor: texto } : { erro: "Digite um horário válido." };
    case "produto":
      return produtos.some((p) => p.id === texto) ? { valor: texto } : { erro: "Escolha um produto da lista." };
  }
}

/** Texto para tabela e auditoria. */
export function escreverValor(campo: Campo, valor: Valor | undefined, produtos: ProdutoResumo[]): string {
  if (campo.tipo === "simNao") return valor ? "Sim" : "Não";
  if (campo.tipo === "produto" && !valor) return campo.vazio ?? "";
  if (valor === null || valor === undefined || valor === "") return "";
  switch (campo.tipo) {
    case "numero":
      return escreverNumero(valor as number) + (campo.unidade ? ` ${campo.unidade}` : "");
    case "opcao":
      return campo.opcoes.find((o) => o.valor === valor)?.rotulo ?? String(valor);
    case "produto":
      return produtos.find((p) => p.id === valor)?.nome ?? "";
    default:
      return String(valor);
  }
}
