"use client";

import { Check, TriangleAlert } from "lucide-react";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";

type Aviso = { texto: string; erro: boolean };
const Avisar = createContext<(texto: string, erro?: boolean) => void>(() => {});

/** Mostra uma mensagem passageira. Os erros ficam mais tempo na tela. */
export const useAvisar = () => useContext(Avisar);

export function Avisos({ children }: { children: ReactNode }) {
  const [aviso, setAviso] = useState<Aviso | null>(null);

  useEffect(() => {
    if (!aviso) return;
    const relogio = setTimeout(() => setAviso(null), aviso.erro ? 9000 : 5000);
    return () => clearTimeout(relogio);
  }, [aviso]);

  const avisar = useCallback((texto: string, erro = false) => setAviso({ texto, erro }), []);
  return (
    <Avisar value={avisar}>
      {children}
      <div role="status" className="pointer-events-none fixed inset-x-4 bottom-6 z-30 flex justify-center">
        {aviso && (
          <p
            className={`flex items-center gap-2.5 rounded-md px-4 py-3 font-medium text-white shadow-lg ${
              aviso.erro ? "bg-vermelho" : "bg-marinho"
            }`}
          >
            {aviso.erro ? (
              <TriangleAlert size={20} className="flex-none" aria-hidden />
            ) : (
              <Check size={20} className="flex-none" aria-hidden />
            )}
            {aviso.texto}
          </p>
        )}
      </div>
    </Avisar>
  );
}
