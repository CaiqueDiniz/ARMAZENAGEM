import type { ReactNode } from "react";

/** Cartão branco com título, para gráficos e tabelas. */
export function Quadro(props: {
  titulo: string;
  nota?: string;
  acao?: ReactNode;
  className?: string;
  /** Tabelas encostam na borda do cartão. */
  semMargem?: boolean;
  children: ReactNode;
}) {
  return (
    <section className={`cartao flex min-w-0 flex-col ${props.className ?? ""}`}>
      <div className="flex flex-wrap items-start justify-between gap-x-5 gap-y-3 px-4 pt-4 sm:px-5">
        <div>
          <h2 className="text-lg">{props.titulo}</h2>
          {props.nota && <p className="text-sm text-tinta-suave">{props.nota}</p>}
        </div>
        {props.acao}
      </div>
      <div className={props.semMargem ? "mt-3" : "flex flex-1 flex-col px-4 pt-4 pb-4 sm:px-5"}>{props.children}</div>
    </section>
  );
}

/** Ocupa o lugar do gráfico quando não há o que mostrar. */
export function SemDados({ children }: { children: ReactNode }) {
  return <p className="m-auto max-w-72 py-8 text-center text-balance text-tinta-suave">{children}</p>;
}
