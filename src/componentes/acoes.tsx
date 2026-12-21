"use client";

import { useTransition, type ReactNode } from "react";
import type { Resultado } from "@/lib/resultado";
import { useAvisar } from "./aviso";
import { ErroGeral, useFormulario, type Acao } from "./formulario";
import { CorpoGaveta, Gaveta, RodapeGaveta } from "./gaveta";

type AcaoDireta = (id: string, anterior: Resultado | null, dados: FormData) => Promise<Resultado>;

/** Botão que registra um passo na hora, sem formulário. */
export function BotaoAcao(props: { acao: AcaoDireta; id: string; secundario?: boolean; children: ReactNode }) {
  const avisar = useAvisar();
  const [enviando, iniciar] = useTransition();
  return (
    <button
      type="button"
      disabled={enviando}
      className={`botao ${props.secundario ? "botao-secundario" : "botao-principal"}`}
      onClick={() =>
        iniciar(async () => {
          const r = await props.acao(props.id, null, new FormData());
          avisar(r.mensagem, !r.ok);
        })
      }
    >
      {props.children}
    </button>
  );
}

/** Painel lateral com formulário: cuida do envio, dos erros e do aviso final. */
export function GavetaFormulario(props: {
  titulo: string;
  acao: Acao;
  botao: string;
  aoFechar: () => void;
  children: (erros: Record<string, string>) => ReactNode;
}) {
  const avisar = useAvisar();
  const form = useFormulario(props.acao, (mensagem) => {
    props.aoFechar();
    avisar(mensagem);
  });
  return (
    <Gaveta titulo={props.titulo} aoFechar={props.aoFechar}>
      <form onSubmit={form.onSubmit} className="flex min-h-0 flex-1 flex-col" noValidate>
        <CorpoGaveta>
          <ErroGeral>{form.mensagemDeErro}</ErroGeral>
          {props.children(form.erros)}
        </CorpoGaveta>
        <RodapeGaveta>
          <button type="button" className="botao botao-secundario" onClick={props.aoFechar}>
            Cancelar
          </button>
          <button className="botao botao-principal" disabled={form.enviando}>
            {form.enviando ? "Salvando..." : props.botao}
          </button>
        </RodapeGaveta>
      </form>
    </Gaveta>
  );
}
