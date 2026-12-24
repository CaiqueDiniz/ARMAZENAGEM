import type { LucideIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { diaDaUnidade, escreverDataHora, horaDaUnidade } from "@/lib/datas";
import "./equipamento.css";

const CORES = {
  verde: { selo: "bg-verde-fundo text-verde", ponto: "bg-verde-vivo" },
  azul: { selo: "bg-ceu text-azul-escuro", ponto: "bg-azul" },
  ardosia: { selo: "bg-ardosia-claro text-tinta", ponto: "bg-ardosia" },
  ambar: { selo: "bg-ambar-fundo text-ambar", ponto: "bg-ambar-vivo" },
};

export type Contagem = { chave: string; cor?: keyof typeof CORES; texto: string };
export type Aparencia = { rotulo: string; cor: keyof typeof CORES; Icone?: LucideIcon };

/** Só a hora quando foi hoje; a data junto quando a operação virou o dia. */
export function quando(iso: string) {
  const data = new Date(iso);
  return diaDaUnidade(data) === diaDaUnidade(new Date()) ? horaDaUnidade(data) : escreverDataHora(iso);
}

/** Título de uma seção de equipamentos, com a contagem de cada situação ao lado. */
export function TituloEquipamentos(props: { titulo: string; resumo: Contagem[] }) {
  return (
    <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
      <h2 className="text-xl">{props.titulo}</h2>
      {props.resumo.length > 0 && (
        <ul className="flex flex-wrap gap-x-5 gap-y-1">
          {props.resumo.map(({ chave, cor, texto }) => (
            <li key={chave} className="flex items-center gap-2">
              {cor && <span className={`size-2 flex-none rounded-full ${CORES[cor].ponto}`} aria-hidden />}
              {texto}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Cartão de um equipamento: nome, situação e, para quem tem acesso, o caminho para os detalhes. */
export function CartaoEquipamento(props: {
  nome: string;
  aparencia: Aparencia;
  href?: string;
  className?: string;
  children: ReactNode;
}) {
  const { rotulo, cor, Icone } = props.aparencia;
  return (
    <li className={`cartao cartao-equipamento @container relative ${props.className ?? ""}`}>
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-lg">
          {props.href ? (
            <Link href={props.href} className="rounded after:absolute after:inset-0 after:z-1 after:rounded-xl">
              {props.nome}
            </Link>
          ) : (
            props.nome
          )}
        </h3>
        <p
          className={`indicador-equipamento flex flex-none items-center gap-1.5 rounded-md px-2 py-1 text-sm font-semibold ${CORES[cor].selo}`}
        >
          {Icone ? <Icone size={14} aria-hidden /> : <span className={`size-2 rounded-full ${CORES[cor].ponto}`} aria-hidden />}
          {rotulo}
        </p>
      </div>
      {props.children}
    </li>
  );
}
