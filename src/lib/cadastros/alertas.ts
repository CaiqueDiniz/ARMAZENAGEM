import type { Armazenamento, Leitura, LimitesAlerta, Registro } from "../dados/tipos";
import { comparar, registrar, type Autor } from "../auditoria";
import { falha, type Resultado } from "../resultado";
import { escreverMinutos, lerNumero } from "../texto";
import type { Entrada } from "./valores";

export type ChaveLimite = keyof Omit<LimitesAlerta, keyof Registro>;

export const LIMITES: { chave: ChaveLimite; rotulo: string; ajuda: string }[] = [
  { chave: "classificacao", rotulo: "Classificação", ajuda: "Do início ao fim da classificação." },
  { chave: "patio", rotulo: "Espera no pátio", ajuda: "Da entrada na fila até sair para o tombador." },
  { chave: "esperaTombador", rotulo: "Espera no tombador", ajuda: "Da chegada ao tombador até iniciar a descarga." },
  { chave: "descarga", rotulo: "Descarga", ajuda: "Do início ao fim da descarga." },
  { chave: "permanencia", rotulo: "Permanência total", ajuda: "Da entrada até a saída da unidade." },
  { chave: "parada", rotulo: "Parada não programada", ajuda: "Do início da parada até ela ser encerrada." },
];

const MAXIMO = 10080; // uma semana

export async function lerLimites(dados: Leitura): Promise<LimitesAlerta> {
  // Arquivos gravados antes das paradas não têm este limite.
  return { ...{ parada: 30 }, ...(await dados.listar("limitesAlerta"))[0] };
}

export async function salvarLimites(
  armazenamento: Armazenamento,
  autor: Autor,
  entrada: Entrada,
): Promise<Resultado> {
  const valores = {} as Record<ChaveLimite, number>;
  const erros: Record<string, string> = {};
  for (const { chave } of LIMITES) {
    const n = lerNumero(entrada[chave] ?? "");
    if (n === null || !Number.isInteger(n) || n < 1 || n > MAXIMO) {
      erros[chave] = "Digite os minutos, de 1 a 10.080.";
    } else valores[chave] = n;
  }
  if (Object.keys(erros).length) return falha(erros);

  const legivel = (v: Record<ChaveLimite, number>) =>
    Object.fromEntries(LIMITES.map((l) => [l.rotulo, escreverMinutos(v[l.chave])]));

  return armazenamento.transacao(async (tx) => {
    const atual = await lerLimites(tx);
    const mudancas = comparar(legivel(atual), legivel(valores));
    if (mudancas.length) {
      await tx.atualizar("limitesAlerta", atual.id, valores);
      await registrar(tx, autor, {
        acao: "alterou",
        entidade: "Limites de tempo",
        registroId: atual.id,
        registroNome: "Limites de tempo",
        mudancas,
      });
    }
    return { ok: true, mensagem: "Limites de tempo salvos." };
  });
}
