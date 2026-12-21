"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { definicaoDe, TIPOS } from "@/lib/cadastros/definicoes";

const ABAS = [
  ...TIPOS.map((tipo) => ({ href: `/cadastros/${tipo}`, rotulo: definicaoDe(tipo).titulo })),
  { href: "/cadastros/limites", rotulo: "Limites de tempo" },
];

export function AbasCadastros() {
  const caminho = usePathname();
  return (
    <nav aria-label="Cadastros" className="max-xl:mb-7">
      <ul className="flex flex-wrap gap-1 xl:flex-col xl:border-l-2 xl:border-linha">
        {ABAS.map((aba) => {
          const atual = caminho === aba.href;
          return (
            <li key={aba.href} className="xl:-ml-0.5">
              <Link
                href={aba.href}
                aria-current={atual ? "page" : undefined}
                className={`block px-3.5 py-2.5 max-xl:rounded-md xl:border-l-2 ${
                  atual
                    ? "font-semibold text-azul max-xl:bg-ceu xl:border-azul"
                    : "text-tinta-suave hover:text-tinta xl:border-transparent"
                }`}
              >
                {aba.rotulo}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
