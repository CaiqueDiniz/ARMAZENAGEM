import type { ReactNode } from "react";

const CORES = {
  verde: "bg-verde-fundo text-verde",
  ambar: "bg-ambar-fundo text-ambar",
  vermelho: "bg-vermelho-fundo text-vermelho",
  azul: "bg-ceu text-azul-escuro",
  neutro: "bg-gelo text-tinta-suave ring-1 ring-inset ring-linha",
};

export type CorSelo = keyof typeof CORES;

export function Selo({ cor, children }: { cor: CorSelo; children: ReactNode }) {
  return (
    <span className={`inline-block rounded px-2 py-0.5 text-sm font-medium whitespace-nowrap ${CORES[cor]}`}>
      {children}
    </span>
  );
}
