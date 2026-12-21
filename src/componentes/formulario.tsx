"use client";

import { startTransition, useActionState, useEffect, useId, useRef, type FormEvent, type ReactNode } from "react";
import type { Resultado } from "@/lib/resultado";

export type Acao = (anterior: Resultado | null, dados: FormData) => Promise<Resultado | null>;

/**
 * Liga um formulário a uma ação do servidor. O envio é feito à mão porque o
 * React limpa os campos ao fim de uma action, e aqui o que a pessoa digitou
 * precisa continuar na tela quando há erro.
 */
export function useFormulario(acao: Acao, aoSalvar?: (mensagem: string) => void) {
  const [estado, enviar, enviando] = useActionState<Resultado | null, FormData>(async (anterior, dados) => {
    const resultado = await acao(anterior, dados);
    if (resultado?.ok) aoSalvar?.(resultado.mensagem);
    return resultado;
  }, null);

  const formulario = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (!estado || estado.ok) return;
    // Leva a pessoa ao que precisa corrigir, mesmo que esteja fora da parte visível.
    const campo = formulario.current?.querySelector<HTMLElement>('[aria-invalid="true"], [data-erro] input');
    if (campo) campo.focus();
    else formulario.current?.querySelector('[role="alert"]')?.scrollIntoView({ block: "nearest" });
  }, [estado]);

  function onSubmit(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (enviando) return;
    formulario.current = evento.currentTarget;
    const dados = new FormData(evento.currentTarget);
    startTransition(() => enviar(dados));
  }

  return {
    onSubmit,
    enviando,
    erros: (estado && !estado.ok && estado.erros) || {},
    mensagemDeErro: estado && !estado.ok ? estado.mensagem : null,
  };
}

type Controle = { id: string; "aria-invalid": boolean; "aria-describedby": string | undefined };

export function Campo(props: {
  rotulo: string;
  ajuda?: string;
  erro?: string;
  /** Chama a atenção para o valor, sem impedir o envio. */
  alerta?: string;
  opcional?: boolean;
  children: (controle: Controle) => ReactNode;
}) {
  const id = useId();
  const { rotulo, ajuda, erro, alerta, opcional, children } = props;
  const nota = erro || alerta || ajuda;
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block font-medium">
        {rotulo}
        {opcional && <span className="font-normal text-tinta-suave"> (opcional)</span>}
      </label>
      {children({
        id,
        "aria-invalid": Boolean(erro),
        "aria-describedby": nota ? `${id}-nota` : undefined,
      })}
      {nota && (
        <p id={`${id}-nota`} className={`mt-1.5 text-sm ${erro ? "font-medium text-vermelho" : alerta ? "font-medium text-ambar" : "text-tinta-suave"}`}>
          {nota}
        </p>
      )}
    </div>
  );
}

export function ErroGeral({ children }: { children: ReactNode }) {
  if (!children) return null;
  return (
    <p role="alert" className="rounded-md bg-vermelho-fundo px-3 py-2.5 font-medium text-vermelho">
      {children}
    </p>
  );
}
