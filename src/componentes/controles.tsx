"use client";

import { Campo } from "./formulario";

type Opcao = { valor: string; rotulo: string; ajuda?: string; desativada?: boolean };

/** Escolha única em botões grandes, boa para o toque. */
export function Opcoes(props: {
  titulo: string;
  nome: string;
  opcoes: Opcao[];
  valor: string;
  aoEscolher: (valor: string) => void;
  erro?: string;
  lado?: boolean;
}) {
  return (
    <fieldset data-erro={props.erro ? "" : undefined}>
      <legend className="mb-1.5 font-medium">{props.titulo}</legend>
      <div className={props.lado ? "grid grid-cols-2 gap-2.5" : "space-y-2.5"}>
        {props.opcoes.map((o) => (
          <label
            key={o.valor}
            className={`flex min-h-12 items-center gap-3 rounded-md px-3.5 py-2.5 ring-1 ring-inset has-focus-visible:outline-3 has-focus-visible:outline-azul ${
              o.desativada
                ? "text-tinta-suave ring-linha"
                : "cursor-pointer ring-contorno has-checked:bg-ceu has-checked:ring-2 has-checked:ring-azul"
            }`}
          >
            <input
              type="radio"
              name={props.nome}
              value={o.valor}
              checked={props.valor === o.valor}
              disabled={o.desativada}
              onChange={() => props.aoEscolher(o.valor)}
              className="marcador outline-none"
            />
            <span>
              <span className="block font-medium">{o.rotulo}</span>
              {o.ajuda && <span className="block text-sm text-tinta-suave">{o.ajuda}</span>}
            </span>
          </label>
        ))}
      </div>
      {props.erro && <p className="mt-1.5 text-sm font-medium text-vermelho">{props.erro}</p>}
    </fieldset>
  );
}

export function TextoLongo(props: { rotulo: string; nome: string; erro?: string; ajuda?: string; opcional?: boolean }) {
  return (
    <Campo rotulo={props.rotulo} erro={props.erro} ajuda={props.ajuda} opcional={props.opcional}>
      {(controle) => <textarea {...controle} name={props.nome} rows={3} maxLength={300} className="entrada" />}
    </Campo>
  );
}
