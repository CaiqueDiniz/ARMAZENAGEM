import type { Alerta } from "./alertas";
import type { Parada } from "./dados/tipos";
import { escreverPlaca } from "./texto";

export type Ocorrencia = {
  chave: string;
  /** Placa do caminhão ou nome do equipamento parado. */
  alvo: string;
  tipo: string;
  detalhe: string;
  desde: string;
  /** Vazio nas paradas em andamento que ainda não viraram alerta. */
  limite: number | null;
  /** Caminhão atrasado é vermelho e equipamento parado é âmbar, como no resto do sistema. */
  cor: "vermelho" | "ambar";
};

const maiuscula = (texto: string) => texto.charAt(0).toUpperCase() + texto.slice(1);

function doAlerta(a: Alerta): Ocorrencia {
  const comum = { chave: a.chave, detalhe: a.detalhe, desde: a.desde, limite: a.limite };
  if (a.placa) {
    const alvo = escreverPlaca(a.placa);
    return { ...comum, alvo, tipo: maiuscula(a.texto.replace(alvo, "").trim()), cor: "vermelho" };
  }
  const [tipo, ...alvo] = a.texto.split(": ");
  return { ...comum, alvo: alvo.join(": "), tipo, cor: "ambar" };
}

/**
 * O que a faixa de alertas da TV mostra: o alerta mais atrasado, as paradas em
 * andamento que não aparecem em outro lugar e os demais alertas. As paradas de
 * tombador ficam no próprio tombador; as longas já estão entre os alertas.
 */
export function ocorrenciasDoPainel(alertas: Alerta[], paradas: Parada[]): Ocorrencia[] {
  const emAndamento = paradas
    .filter((p) => p.local.tipo !== "tombador" && !alertas.some((a) => a.chave === `${p.id}-parada`))
    .map(
      (p): Ocorrencia => ({
        chave: `${p.id}-andamento`,
        alvo: p.local.nome,
        tipo: "Parada em andamento",
        detalhe: p.motivoNome,
        desde: p.inicio,
        limite: null,
        cor: "ambar",
      }),
    );
  const [primeiro, ...demais] = alertas.map(doAlerta);
  return primeiro ? [primeiro, ...emAndamento, ...demais] : emAndamento;
}

/** Divide em páginas de tamanho parecido, para não sobrar um item sozinho na última. */
export function dividirEmPaginas(total: number, porPagina: number): { inicio: number; fim: number }[] {
  const paginas = Math.max(1, Math.ceil(total / porPagina));
  return Array.from({ length: paginas }, (_, i) => ({
    inicio: Math.ceil((i * total) / paginas),
    fim: Math.ceil(((i + 1) * total) / paginas),
  }));
}
