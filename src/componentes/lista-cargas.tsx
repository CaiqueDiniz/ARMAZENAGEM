import { TriangleAlert } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import type { Carga } from "@/lib/dados/tipos";
import { STATUS } from "@/lib/cargas/etapas";
import { Decorrido } from "./ao-vivo";
import { Placa } from "./placa";
import { Selo } from "./selo";

export type CargaNaTela = { carga: Carga; espera: { desde: string; limite: number | null } | null };

export function Secao({ titulo, total, children }: { titulo: string; total?: number; children: ReactNode }) {
  return (
    <section className="mb-9">
      <h2 className="mb-3 text-xl">
        {titulo}
        {total !== undefined && <span className="ml-2 font-medium text-tinta-suave">{total}</span>}
      </h2>
      {children}
    </section>
  );
}

export function Lista({ vazio, children }: { vazio: string; children: ReactNode[] }) {
  if (!children.length) {
    return <p className="rounded-lg bg-white px-5 py-6 text-tinta-suave ring-1 ring-linha">{vazio}</p>;
  }
  return <ul className="divide-y divide-linha rounded-lg bg-white ring-1 ring-linha">{children}</ul>;
}

/** Uma carga em lista: placa, dados, há quanto tempo está na etapa e o que dá para fazer. */
export function ItemCarga(props: {
  item: CargaNaTela;
  posicao?: number;
  mostrarStatus?: boolean;
  nota?: string | null;
  children?: ReactNode;
}) {
  const { carga, espera } = props.item;
  const pessoas = [carga.transportadora, carga.motorista].filter(Boolean).join(", ");
  return (
    <li className="flex flex-wrap items-center gap-x-5 gap-y-3 px-5 py-3.5">
      {props.posicao !== undefined && (
        <span className="w-7 text-center font-estreita text-2xl font-semibold text-azul">
          {props.posicao}
          <span className="sr-only">º da fila</span>
        </span>
      )}
      <Link href={`/cargas/${carga.id}`} className="rounded" aria-label={`Abrir carga ${carga.numero}, ${carga.placa}`}>
        <Placa placa={carga.placa} />
      </Link>
      <div className="min-w-44 flex-1">
        <p className="font-medium">
          {carga.produtoNome}
          <span className="font-normal text-tinta-suave">, carga {carga.numero}</span>
        </p>
        {pessoas && <p className="text-sm text-tinta-suave">{pessoas}</p>}
        {props.nota && <p className="text-sm">{props.nota}</p>}
        {carga.ocorrencias.length > 0 && (
          <p className="mt-0.5 flex items-center gap-1.5 text-sm font-medium text-ambar">
            <TriangleAlert size={15} aria-hidden />
            {carga.ocorrencias.at(-1)?.texto}
          </p>
        )}
      </div>
      {props.mostrarStatus && <Selo cor={STATUS[carga.status].cor}>{STATUS[carga.status].rotulo}</Selo>}
      {espera && (
        <p className="min-w-24 text-lg">
          <span className="sr-only">Há </span>
          <Decorrido {...espera} />
        </p>
      )}
      {props.children && <div className="flex flex-wrap gap-2.5">{props.children}</div>}
    </li>
  );
}
