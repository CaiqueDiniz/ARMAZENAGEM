"use client";

import {
  Bell,
  BookOpen,
  ChartColumn,
  ClipboardList,
  DatabaseBackup,
  DoorOpen,
  FileText,
  FlaskConical,
  History,
  House,
  KeyRound,
  ListOrdered,
  LogOut,
  Menu,
  OctagonPause,
  Package,
  Route,
  Truck,
  Users,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { acaoSair } from "@/app/(acesso)/acoes";
import { Marca } from "./marca";

const ICONES = {
  inicio: House,
  alertas: Bell,
  portaria: DoorOpen,
  classificacao: FlaskConical,
  patio: ListOrdered,
  tombadores: Truck,
  paradas: OctagonPause,
  cargas: Package,
  rastreabilidade: Route,
  cadastros: ClipboardList,
  usuarios: Users,
  alteracoes: History,
  indicadores: ChartColumn,
  relatorios: FileText,
  copias: DatabaseBackup,
};

export type ItemMenu = { href: string; rotulo: string; icone: keyof typeof ICONES };

function Contagem({ total }: { total: number }) {
  return (
    <span className="min-w-6 rounded-full bg-vermelho px-1.5 text-center text-sm leading-6 font-semibold text-white">
      {total}
      <span className="sr-only"> {total === 1 ? "alerta" : "alertas"}</span>
    </span>
  );
}

export function Navegacao(props: { itens: ItemMenu[]; alertas: number; nome: string; perfis: string }) {
  const { itens, alertas, nome, perfis } = props;
  const caminho = usePathname();
  const [aberto, setAberto] = useState(false);
  const estaEm = (href: string) => (href === "/" ? caminho === "/" : caminho.startsWith(href));
  const acessorio = "flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-left hover:bg-marinho-claro";

  return (
    <header className="sobre-azul z-20 print:hidden bg-marinho text-white max-lg:sticky max-lg:top-0 max-lg:max-h-dvh max-lg:overflow-y-auto lg:fixed lg:inset-y-0 lg:w-64 lg:overflow-y-auto">
      <div className="flex min-h-full flex-col">
        <div className="flex items-center justify-between px-5 py-3 lg:py-7">
          <Link href="/" className="rounded-md" onClick={() => setAberto(false)}>
            <Marca />
          </Link>
          {alertas > 0 && (
            <Link href="/alertas" className="mr-2 ml-auto rounded-md p-3 lg:hidden" onClick={() => setAberto(false)}>
              <Contagem total={alertas} />
            </Link>
          )}
          <button
            type="button"
            className="rounded-md p-3 hover:bg-marinho-claro lg:hidden"
            aria-expanded={aberto}
            aria-controls="menu"
            aria-label={aberto ? "Fechar menu" : "Abrir menu"}
            onClick={() => setAberto(!aberto)}
          >
            {aberto ? <X aria-hidden /> : <Menu aria-hidden />}
          </button>
        </div>

        <div id="menu" className={`flex-1 flex-col justify-between gap-6 px-3 pb-5 lg:flex ${aberto ? "flex" : "hidden"}`}>
          <nav aria-label="Principal">
            <ul className="space-y-1">
              {itens.map((item) => {
                const Icone = ICONES[item.icone];
                const atual = estaEm(item.href);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={atual ? "page" : undefined}
                      onClick={() => setAberto(false)}
                      className={`flex items-center gap-3 rounded-md px-3 py-2 font-medium ${
                        atual ? "bg-white text-marinho" : "hover:bg-marinho-claro"
                      }`}
                    >
                      <Icone size={20} aria-hidden />
                      <span className="flex-1">{item.rotulo}</span>
                      {item.icone === "alertas" && alertas > 0 && <Contagem total={alertas} />}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>

          <div className="border-t border-marinho-claro pt-4">
            <p className="px-3 font-medium">{nome}</p>
            <p className="mb-2 px-3 text-sm text-ceu">{perfis}</p>
            <Link href="/manual" className={acessorio} onClick={() => setAberto(false)}>
              <BookOpen size={18} aria-hidden />
              Manual
            </Link>
            <Link href="/trocar-senha" className={acessorio}>
              <KeyRound size={18} aria-hidden />
              Trocar senha
            </Link>
            <form action={acaoSair}>
              <button className={acessorio}>
                <LogOut size={18} aria-hidden />
                Sair
              </button>
            </form>
          </div>
        </div>
      </div>
    </header>
  );
}
