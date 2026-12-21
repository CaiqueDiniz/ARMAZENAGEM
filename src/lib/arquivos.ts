const TIPOS = {
  pdf: "application/pdf",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  json: "application/json",
};

/** Resposta com um arquivo. O PDF abre no navegador; os demais são baixados. */
export function enviarArquivo(conteudo: BodyInit, nome: string, tipo: keyof typeof TIPOS) {
  return new Response(conteudo, {
    headers: {
      "Content-Type": TIPOS[tipo],
      "Content-Disposition": `${tipo === "pdf" ? "inline" : "attachment"}; filename="${nome}.${tipo}"`,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export const recusar = (mensagem: string, status: number) =>
  new Response(mensagem, { status, headers: { "Content-Type": "text/plain; charset=utf-8" } });
