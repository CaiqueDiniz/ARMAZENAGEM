import Link from "next/link";
import "./graficos.css";

export type Faixa = { id: string; nome: string; valor: number; href?: string };

/** Compara a mesma contagem entre equipamentos ou turnos, com o número ao lado da barra. */
export function GraficoFaixas({ faixas, unidade }: { faixas: Faixa[]; unidade: string }) {
  const maior = Math.max(1, ...faixas.map((f) => f.valor));
  return (
    <div className="flex flex-1 flex-col">
      <p className="mb-3 text-sm text-tinta-suave" aria-hidden>
        {unidade}
      </p>
      <ul className="grid flex-1 grid-cols-[minmax(0,auto)_minmax(0,1fr)] content-evenly gap-x-4 gap-y-3">
        {faixas.map((f) => (
          <li key={f.id} className="col-span-2 grid grid-cols-subgrid items-center">
            {f.href ? (
              <Link href={f.href} className="rounded font-medium text-azul underline underline-offset-4">
                {f.nome}
              </Link>
            ) : (
              <span className="font-medium">{f.nome}</span>
            )}
            <span className="flex items-center gap-2.5 border-l border-contorno pr-12">
              <span className="relative h-8 w-full">
                <span
                  className="grafico-faixa block h-8 rounded-r bg-azul"
                  style={{ width: f.valor > 0 ? `max(2px, ${(f.valor / maior) * 100}%)` : 0 }}
                />
                <span
                  className="absolute top-0 pl-2.5 leading-8 font-semibold"
                  style={{ left: `${(f.valor / maior) * 100}%` }}
                >
                  {f.valor.toLocaleString("pt-BR")}
                </span>
              </span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
