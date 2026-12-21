"use client";

import { Maximize } from "lucide-react";

export function BotaoTelaCheia() {
  return (
    <button
      type="button"
      className="botao botao-secundario so-janela"
      onClick={() => document.documentElement.requestFullscreen().catch(() => {})}
    >
      <Maximize size={18} aria-hidden />
      Tela cheia
    </button>
  );
}
