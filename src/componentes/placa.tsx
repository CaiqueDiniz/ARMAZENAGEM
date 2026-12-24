import { escreverPlaca } from "@/lib/texto";

const TAMANHOS = {
  normal: { caixa: "min-w-25 text-lg", faixa: "h-1.5", texto: "px-2 py-0.5" },
  grande: { caixa: "min-w-40 text-3xl", faixa: "h-2.5", texto: "px-3 py-1" },
  /* Na TV, acompanha o tamanho do texto em volta. */
  tv: { caixa: "min-w-[4.6em]", faixa: "h-[0.24em]", texto: "px-[0.35em] py-[0.04em]" },
};

/** A placa do caminhão, com a faixa azul, é como todos identificam a carga. */
export function Placa(props: { placa: string; grande?: boolean; tamanho?: keyof typeof TAMANHOS }) {
  const t = TAMANHOS[props.tamanho ?? (props.grande ? "grande" : "normal")];
  return (
    <span
      className={`inline-block overflow-hidden rounded border-2 border-marinho bg-white text-center font-estreita font-semibold whitespace-nowrap text-marinho ${t.caixa}`}
    >
      <span className={`block bg-azul ${t.faixa}`} />
      <span className={`block leading-tight tracking-wide ${t.texto}`}>{escreverPlaca(props.placa)}</span>
    </span>
  );
}
