"use client";

import { useEffect } from "react";

/** Na TV não há quem clique em "tentar de novo": recarrega assim que o sistema responder. */
export default function ErroPainel() {
  useEffect(() => {
    const relogio = setInterval(async () => {
      const resposta = await fetch("/api/versao", { cache: "no-store" }).catch(() => null);
      if (resposta) location.reload();
    }, 15000);
    return () => clearInterval(relogio);
  }, []);

  return (
    <main className="flex min-h-dvh items-center justify-center bg-marinho p-8 text-center text-white">
      <div>
        <h1 className="text-4xl">Painel fora do ar</h1>
        <p className="mt-3 text-xl text-ceu">Tentando de novo a cada 15 segundos.</p>
      </div>
    </main>
  );
}
