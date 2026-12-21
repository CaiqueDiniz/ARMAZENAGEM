"use client";

import { Campo, ErroGeral, useFormulario, type Acao } from "@/componentes/formulario";

export type CampoAcesso = { nome: string; rotulo: string; senha?: boolean; completar: string; ajuda?: string };

export function FormularioAcesso({ acao, campos, botao }: { acao: Acao; campos: CampoAcesso[]; botao: string }) {
  const form = useFormulario(acao);
  return (
    <form method="post" onSubmit={form.onSubmit} className="space-y-5" noValidate>
      <ErroGeral>{form.mensagemDeErro}</ErroGeral>
      {campos.map((c) => (
        <Campo key={c.nome} rotulo={c.rotulo} ajuda={c.ajuda} erro={form.erros[c.nome]}>
          {(controle) => (
            <input
              {...controle}
              name={c.nome}
              type={c.senha ? "password" : "text"}
              autoComplete={c.completar}
              autoCapitalize={c.nome === "login" ? "none" : undefined}
              spellCheck={false}
              className="entrada"
            />
          )}
        </Campo>
      ))}
      <button className="botao botao-principal w-full" disabled={form.enviando}>
        {form.enviando ? "Aguarde..." : botao}
      </button>
    </form>
  );
}
