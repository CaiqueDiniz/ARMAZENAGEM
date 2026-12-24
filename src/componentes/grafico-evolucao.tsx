"use client";

import { useState } from "react";
import { GraficoColunas, type Coluna } from "./grafico-colunas";
import { Quadro } from "./quadro";

const MEDIDAS = { volume: "Volume", descargas: "Descargas" } as const;
type Medida = keyof typeof MEDIDAS;

/** O recebimento ao longo do período, em toneladas ou em número de descargas. */
export function GraficoEvolucao(props: {
  volume: Coluna[];
  descargas: Coluna[];
  eixoX: string;
  vazio: Partial<Record<Medida, string>>;
  className?: string;
}) {
  const [medida, setMedida] = useState<Medida>("volume");
  return (
    <Quadro
      titulo="Evolução do recebimento"
      className={props.className}
      acao={
        <div role="group" aria-label="Medida do gráfico" className="flex rounded-md bg-gelo p-0.5 ring-1 ring-linha">
          {(Object.keys(MEDIDAS) as Medida[]).map((m) => (
            <button
              key={m}
              type="button"
              aria-pressed={m === medida}
              onClick={() => setMedida(m)}
              className={`rounded px-3 py-1.5 text-sm font-semibold ${m === medida ? "bg-azul text-white" : "text-tinta-suave hover:text-tinta"}`}
            >
              {MEDIDAS[m]}
            </button>
          ))}
        </div>
      }
    >
      <GraficoColunas
        colunas={props[medida]}
        inteiro={medida === "descargas"}
        eixoY={medida === "volume" ? "Toneladas recebidas" : "Descargas concluídas"}
        eixoX={props.eixoX}
        vazio={props.vazio[medida]}
      />
    </Quadro>
  );
}
