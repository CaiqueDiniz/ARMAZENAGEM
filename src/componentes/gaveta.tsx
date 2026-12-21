"use client";

import { X } from "lucide-react";
import { useEffect, useId, useRef, type ReactNode } from "react";

/** Painel lateral. É montado quando abre e desmontado quando fecha. */
export function Gaveta({ titulo, aoFechar, children }: { titulo: string; aoFechar: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();

  useEffect(() => {
    const dialogo = ref.current;
    dialogo?.showModal();
    // Sem isto o foco iria para o botão de fechar, e não para o primeiro campo.
    dialogo?.querySelector<HTMLElement>("form :is(input, select, textarea):not(:disabled, [type=hidden])")?.focus();
    return () => dialogo?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      className="gaveta"
      aria-labelledby={id}
      onCancel={(e) => {
        e.preventDefault();
        aoFechar();
      }}
    >
      <div className="flex h-full flex-col">
        <div className="flex items-center justify-between gap-4 bg-marinho px-6 py-4 text-white sobre-azul">
          <h2 id={id} className="text-xl">
            {titulo}
          </h2>
          <button type="button" onClick={aoFechar} aria-label="Fechar" className="-mr-2 rounded-md p-2 hover:bg-marinho-claro">
            <X size={22} aria-hidden />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

export function CorpoGaveta({ children }: { children: ReactNode }) {
  return <div className="flex-1 space-y-5 overflow-y-auto px-6 py-6">{children}</div>;
}

export function RodapeGaveta({ children }: { children: ReactNode }) {
  return <div className="flex justify-end gap-3 border-t border-linha px-6 py-4">{children}</div>;
}
