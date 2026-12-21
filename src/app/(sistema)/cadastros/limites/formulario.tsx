"use client";

import { useState } from "react";
import { useAvisar } from "@/componentes/aviso";
import { Campo, ErroGeral, useFormulario } from "@/componentes/formulario";
import { escreverMinutos, lerNumero } from "@/lib/texto";
import { acaoSalvarLimites } from "../acoes";

type CampoLimite = { chave: string; rotulo: string; ajuda: string; minutos: number };

export function FormularioLimites({ campos, podeEditar }: { campos: CampoLimite[]; podeEditar: boolean }) {
  const avisar = useAvisar();
  const form = useFormulario(acaoSalvarLimites, avisar);
  return (
      <form onSubmit={form.onSubmit} className="max-w-xl rounded-lg bg-white p-6 ring-1 ring-linha" noValidate>
        <fieldset disabled={!podeEditar} className="space-y-5">
          <ErroGeral>{form.mensagemDeErro}</ErroGeral>
          {campos.map((c) => (
            <Campo key={c.chave} rotulo={c.rotulo} ajuda={c.ajuda} erro={form.erros[c.chave]}>
              {(controle) => <Minutos {...controle} name={c.chave} inicial={c.minutos} />}
            </Campo>
          ))}
          {podeEditar && (
            <button className="botao botao-principal" disabled={form.enviando}>
              {form.enviando ? "Salvando..." : "Salvar limites"}
            </button>
          )}
        </fieldset>
      </form>
  );
}

function Minutos({ inicial, ...atributos }: { inicial: number; id: string; name: string }) {
  const [texto, setTexto] = useState(String(inicial));
  const minutos = lerNumero(texto);
  return (
    <div className="flex items-center gap-3">
      <input
        {...atributos}
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        inputMode="numeric"
        autoComplete="off"
        className="entrada max-w-28"
      />
      <span>minutos</span>
      {minutos !== null && minutos >= 60 && Number.isInteger(minutos) && (
        <span className="text-tinta-suave">ou {escreverMinutos(minutos)}</span>
      )}
    </div>
  );
}
