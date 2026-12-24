"use client";

import { useEffect } from "react";
import "./painel.css";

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
    <main className="painel-tv items-center justify-center text-center">
      <div>
        <h1 className="text-4xl">Painel fora do ar</h1>
        <p className="mt-3 text-xl text-tinta-suave">Tentando de novo a cada 15 segundos.</p>
      </div>
    </main>
  );
}
