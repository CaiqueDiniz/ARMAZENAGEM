"use client";

import { ChevronDown, Download, Eye, FileSpreadsheet, FileText } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef } from "react";

const OPCAO = "flex w-full items-center gap-3 rounded-md px-3 py-2.5 font-medium hover:bg-gelo";

/** Baixa o relatório com os mesmos filtros da tela. */
export function MenuExportar({ pdf, excel, previa }: { pdf: string; excel: string; previa: string }) {
  const menu = useRef<HTMLDetailsElement>(null);
  const fechar = () => menu.current?.removeAttribute("open");

  useEffect(() => {
    const aoClicar = (e: PointerEvent) => {
      if (!menu.current?.contains(e.target as Node)) menu.current?.removeAttribute("open");
    };
    document.addEventListener("pointerdown", aoClicar);
    return () => document.removeEventListener("pointerdown", aoClicar);
  }, []);

  return (
    <details
      ref={menu}
      className="group relative self-start"
      onKeyDown={(e) => {
        if (e.key !== "Escape" || !menu.current?.open) return;
        fechar();
        menu.current.querySelector("summary")?.focus();
      }}
    >
      <summary className="botao botao-secundario list-none [&::-webkit-details-marker]:hidden">
        <Download size={18} aria-hidden />
        Exportar
        <ChevronDown size={16} className="group-open:rotate-180" aria-hidden />
      </summary>
      <div className="absolute left-0 z-20 mt-1.5 w-60 rounded-lg border border-linha bg-white p-1.5 shadow-lg sm:right-0 sm:left-auto">
        <a href={pdf} target="_blank" className={OPCAO} onClick={fechar}>
          <FileText size={18} className="text-azul" aria-hidden />
          Abrir PDF
        </a>
        <a href={excel} className={OPCAO} onClick={fechar}>
          <FileSpreadsheet size={18} className="text-azul" aria-hidden />
          Baixar Excel
        </a>
        <Link href={previa} className={OPCAO} onClick={fechar}>
          <Eye size={18} className="text-azul" aria-hidden />
          Ver o relatório na tela
        </Link>
      </div>
    </details>
  );
}
