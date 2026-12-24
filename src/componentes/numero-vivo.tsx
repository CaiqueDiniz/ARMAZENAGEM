"use client";

import { useState } from "react";

/** Número que dá um leve sinal quando muda. Ao abrir a tela, aparece parado. */
export function NumeroVivo({ valor }: { valor: number }) {
  const [anterior, setAnterior] = useState(valor);
  const [mudancas, setMudancas] = useState(0);
  if (valor !== anterior) {
    setAnterior(valor);
    setMudancas(mudancas + 1);
  }
  return (
    <span key={mudancas} className={`inline-block ${mudancas ? "numero-mudou" : ""}`}>
      {valor}
    </span>
  );
}
