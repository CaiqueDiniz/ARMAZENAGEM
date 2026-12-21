"use client";

import { useEffect, useRef } from "react";
import { useAvisar } from "./aviso";

/** Avisa na tela quando surge um alerta novo. Os que já existiam ao abrir ficam só na contagem do menu. */
export function AvisaAlertas({ alertas }: { alertas: { chave: string; texto: string }[] }) {
  const avisar = useAvisar();
  const conhecidos = useRef<Set<string> | null>(null);

  useEffect(() => {
    const antes = conhecidos.current;
    conhecidos.current = new Set(alertas.map((a) => a.chave));
    const novos = antes ? alertas.filter((a) => !antes.has(a.chave)) : [];
    if (novos.length) avisar(novos[0].texto + (novos.length > 1 ? ` e mais ${novos.length - 1}` : ""), true);
  }, [alertas, avisar]);

  return null;
}
