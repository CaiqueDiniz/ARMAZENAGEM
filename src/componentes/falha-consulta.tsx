"use client";

import { CloudAlert } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";

/** Falha ao consultar os dados. Não é o mesmo que não haver registros, e a tela precisa deixar isso claro. */
export function FalhaConsulta({ titulo }: { titulo: string }) {
  const router = useRouter();
  const [tentando, iniciar] = useTransition();
  return (
    <div role="alert" className="cartao flex flex-col items-center px-6 py-14 text-center">
      <span className="grid size-12 place-items-center rounded-lg bg-ambar-claro text-ambar-vivo">
        <CloudAlert size={24} aria-hidden />
      </span>
      <h2 className="mt-4 text-xl">{titulo}</h2>
      <p className="mt-1 mb-5 max-w-md text-balance text-tinta-suave">
        O sistema não respondeu à consulta. Isso não quer dizer que não houve movimento no período.
      </p>
      <button type="button" className="botao botao-principal" disabled={tentando} onClick={() => iniciar(() => router.refresh())}>
        {tentando ? "Consultando…" : "Tentar de novo"}
      </button>
    </div>
  );
}
