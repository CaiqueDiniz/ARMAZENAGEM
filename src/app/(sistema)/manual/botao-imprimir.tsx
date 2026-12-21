"use client";

import { Printer } from "lucide-react";

export const BotaoImprimir = () => (
  <button type="button" className="botao botao-secundario print:hidden" onClick={() => window.print()}>
    <Printer size={18} aria-hidden />
    Imprimir manual
  </button>
);
