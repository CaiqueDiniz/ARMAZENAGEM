"use client";

import { Maximize, Minimize } from "lucide-react";
import { useSyncExternalStore } from "react";

function acompanhar(avisar: () => void) {
  document.addEventListener("fullscreenchange", avisar);
  return () => document.removeEventListener("fullscreenchange", avisar);
}

/** Só aparece onde o navegador permite tela cheia. */
export function BotaoTelaCheia() {
  const permite = useSyncExternalStore(acompanhar, () => document.fullscreenEnabled, () => false);
  const cheia = useSyncExternalStore(acompanhar, () => document.fullscreenElement !== null, () => false);
  if (!permite) return null;
  const Icone = cheia ? Minimize : Maximize;
  return (
    <button
      type="button"
      className="tv-controle"
      aria-label={cheia ? "Sair da tela cheia" : undefined}
      title={cheia ? "Sair da tela cheia" : undefined}
      onClick={() => (cheia ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {})}
    >
      <Icone className="size-[1.1em]" aria-hidden />
      Tela cheia
    </button>
  );
}
