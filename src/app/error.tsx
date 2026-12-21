"use client";

export default function Erro({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto max-w-xl px-6 py-20">
      <h1 className="text-3xl">Não foi possível abrir esta tela</h1>
      <p className="mt-2 mb-6 text-tinta-suave">
        Tente de novo. Se continuar, avise o responsável pelo sistema: o motivo está registrado no servidor.
      </p>
      <button type="button" className="botao botao-principal" onClick={reset}>
        Tentar de novo
      </button>
    </main>
  );
}
