"use client";

import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { dividirEmPaginas } from "@/lib/painel";

const TROCA_MS = 12000;

/**
 * Lista que, quando não cabe na tela, mostra uma parte de cada vez e volta ao
 * começo. Na TV não há quem role a página, então nada pode ficar só de fora.
 */
export function Alternancia(props: {
  titulo?: ReactNode;
  /** Fica sempre à vista, ao lado da parte que alterna. */
  fixo?: ReactNode;
  porPagina: number;
  /** Quantos itens cabem lado a lado antes de dividir em duas fileiras. */
  porFileira?: number;
  className?: string;
  children: ReactNode[];
}) {
  const { titulo, fixo, porPagina, porFileira = 1, className = "", children } = props;
  const paginas = dividirEmPaginas(children.length, porPagina);
  const alterna = paginas.length > 1;
  const [passo, setPasso] = useState(0);

  useEffect(() => {
    if (!alterna) return;
    const relogio = setInterval(() => setPasso((p) => p + 1), TROCA_MS);
    return () => clearInterval(relogio);
  }, [alterna]);

  const pagina = passo % paginas.length;
  const visiveis = children.slice(paginas[pagina].inicio, paginas[pagina].fim);
  const colunas = visiveis.length <= porFileira ? visiveis.length : Math.ceil(visiveis.length / 2);
  const indicador = alterna && (
    <p className="tv-pagina-atual">
      {pagina + 1} de {paginas.length}
    </p>
  );
  return (
    <>
      {titulo && (
        <div className="tv-titulo">
          {titulo}
          {indicador}
        </div>
      )}
      <div className="tv-lista">
        {fixo}
        {visiveis.length > 0 && (
          <ul key={pagina} className={`tv-alterna ${className}`} style={{ "--colunas": Math.max(1, colunas) } as CSSProperties}>
            {visiveis}
          </ul>
        )}
        {!titulo && indicador}
      </div>
    </>
  );
}
