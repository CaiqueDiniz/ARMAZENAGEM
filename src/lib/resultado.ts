export type Falha = { ok: false; mensagem: string; erros?: Record<string, string> };

/** Resposta de toda gravação: deu certo, ou quais campos precisam de correção. */
export type Resultado = { ok: true; mensagem: string } | Falha;

export function falha(erros: Record<string, string>, mensagem = "Corrija os campos indicados."): Falha {
  return { ok: false, mensagem, erros };
}
