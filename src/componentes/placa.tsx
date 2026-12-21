import { escreverPlaca } from "@/lib/texto";

const TAMANHOS = {
  normal: { caixa: "min-w-25 text-lg", faixa: "h-1.5", texto: "px-2 py-0.5" },
  grande: { caixa: "min-w-40 text-3xl", faixa: "h-2.5", texto: "px-3 py-1" },
  /* Para a TV, acompanha a altura da tela. */
  tv: {
    caixa: "min-w-[4.6em] text-[clamp(1.75rem,5.6vh,5rem)]",
    faixa: "h-[0.28em]",
    texto: "px-[0.35em] py-[0.08em]",
  },
  tvMenor: {
    caixa: "min-w-[4.6em] text-[clamp(1.25rem,3.3vh,3rem)]",
    faixa: "h-[0.24em]",
    texto: "px-[0.35em] py-[0.04em]",
  },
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
