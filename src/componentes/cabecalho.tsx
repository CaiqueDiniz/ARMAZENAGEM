import type { ReactNode } from "react";

export function Cabecalho({ titulo, descricao, children }: { titulo: string; descricao?: ReactNode; children?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
      <div>
        <h1 className="text-3xl">{titulo}</h1>
        {descricao && <p className="mt-1 max-w-prose text-tinta-suave">{descricao}</p>}
      </div>
      {children}
    </div>
  );
}
