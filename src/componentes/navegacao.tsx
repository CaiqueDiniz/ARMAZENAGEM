"use client";

import {
  Bell,
  BookOpen,
  ChartColumn,
  ChevronDown,
  ChevronsUpDown,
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
  PanelLeftClose,
  PanelLeftOpen,
  Route,
  Truck,
  Users,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState, type SyntheticEvent } from "react";
import { acaoSair } from "@/app/(acesso)/acoes";
import { guardarMenu, RECOLHIDO } from "@/lib/menu";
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
export type GrupoMenu = { id: string; rotulo: string; itens: ItemMenu[] };

type Dados = { grupos: GrupoMenu[]; alertas: number; nome: string; perfis: string };

function Contagem({ total, className = "" }: { total: number; className?: string }) {
  return (
    <span
      className={`min-w-6 rounded-full bg-vermelho px-1.5 text-center text-sm leading-6 font-semibold text-white ${className}`}
    >
      {total}
      <span className="sr-only"> {total === 1 ? "alerta" : "alertas"}</span>
    </span>
  );
}

const iniciais = (nome: string) => {
  const partes = nome.trim().split(/\s+/);
  return (partes[0].charAt(0) + (partes.length > 1 ? partes[partes.length - 1].charAt(0) : "")).toUpperCase();
};

const BOTAO = "flex-none rounded-md p-2.5 text-ceu hover:bg-marinho-claro hover:text-white";
const OPCAO = "flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-left hover:bg-white/10";

/** Nome, função e opções de conta. As opções abrem por cima, na camada superior do navegador. */
function Conta({ nome, perfis, recolhido, aoNavegar }: Omit<Dados, "grupos" | "alertas"> & Estado) {
  const id = useId();
  const opcoes = useRef<HTMLDivElement>(null);
  const fechar = () => {
    opcoes.current?.hidePopover();
    aoNavegar?.();
  };
  return (
    <div className="flex-none border-t border-white/10 p-3">
      <button
        type="button"
        popoverTarget={id}
        aria-label={`Conta de ${nome}, ${perfis}`}
        className="flex w-full items-center gap-3 overflow-hidden rounded-lg p-1.5 text-left hover:bg-marinho-claro"
      >
        <span className="grid size-9 flex-none place-items-center rounded-full bg-ceu text-sm font-semibold text-marinho">
          {iniciais(nome)}
        </span>
        <span className={`menu-rotulo min-w-0 flex-1 ${recolhido ? "opacity-0" : ""}`}>
          <span className="block truncate leading-snug font-medium">{nome}</span>
          <span className="block truncate text-sm leading-snug text-ceu">{perfis}</span>
        </span>
        <ChevronsUpDown size={16} className={`menu-rotulo flex-none text-ceu ${recolhido ? "opacity-0" : ""}`} aria-hidden />
      </button>
      <div
        id={id}
        ref={opcoes}
        popover="auto"
        className="menu-conta fixed inset-auto bottom-19 left-3 m-0 w-56 rounded-lg border border-white/15 bg-marinho-claro p-1.5 text-white shadow-lg"
      >
        {recolhido && (
          <div className="mb-1 border-b border-white/15 px-3 pt-1.5 pb-2.5">
            <p className="font-medium">{nome}</p>
            <p className="text-sm text-ceu">{perfis}</p>
          </div>
        )}
        <Link href="/manual" className={OPCAO} onClick={fechar}>
          <BookOpen size={18} aria-hidden />
          Manual
        </Link>
        <Link href="/trocar-senha" className={OPCAO} onClick={fechar}>
          <KeyRound size={18} aria-hidden />
          Trocar senha
        </Link>
        <form action={acaoSair}>
          <button className={OPCAO}>
            <LogOut size={18} aria-hidden />
            Sair
          </button>
        </form>
      </div>
    </div>
  );
}

type Estado = { recolhido: boolean; aoNavegar?: () => void };

function Itens(props: Omit<Dados, "nome" | "perfis"> & Estado & { fechados: string[]; aoAlternar: (grupo: string) => void }) {
  const { grupos, alertas, recolhido, fechados, aoAlternar, aoNavegar } = props;
  const caminho = usePathname();
  const base = useId();
  const [dica, setDica] = useState<{ texto: string; y: number } | null>(null);
  const estaEm = (href: string) => (href === "/" ? caminho === "/" : caminho.startsWith(href));
  const esconder = () => setDica(null);
  const mostrar = (texto: string) => (e: SyntheticEvent<HTMLElement>) => {
    const { top, height } = e.currentTarget.getBoundingClientRect();
    setDica({ texto, y: top + height / 2 });
  };

  return (
    <>
      <nav
        aria-label="Principal"
        className={`menu-rolagem min-h-0 flex-1 overflow-x-hidden overflow-y-auto px-3 pb-4 ${recolhido ? "[scrollbar-width:none]!" : ""}`}
        onScroll={esconder}
        onKeyDown={(e) => e.key === "Escape" && esconder()}
      >
        {grupos.map((grupo, i) => {
          const aberto = recolhido || !fechados.includes(grupo.id);
          const temAlerta = alertas > 0 && grupo.itens.some((item) => item.icone === "alertas");
          return (
            <div key={grupo.id} role="group" aria-label={grupo.rotulo}>
              {recolhido ? (
                <div className={i === 0 ? "h-3" : "mx-2 my-2 border-t border-white/15"} />
              ) : (
                <button
                  type="button"
                  aria-expanded={aberto}
                  aria-controls={`${base}${grupo.id}`}
                  onClick={() => aoAlternar(grupo.id)}
                  className={`flex w-full items-center gap-2 overflow-hidden rounded-md px-3.5 pt-3.5 pb-1.5 text-left text-xs font-semibold tracking-wide whitespace-nowrap uppercase hover:text-white ${
                    !aberto && grupo.itens.some((item) => estaEm(item.href)) ? "text-white" : "text-ceu/80"
                  } -outline-offset-3!`}
                >
                  {grupo.rotulo}
                  <ChevronDown size={14} className={`menu-seta flex-none ${aberto ? "" : "-rotate-90"}`} aria-hidden />
                  {!aberto && temAlerta && <Contagem total={alertas} className="ml-auto" />}
                </button>
              )}
              <div id={`${base}${grupo.id}`} className="menu-grupo" data-fechado={!aberto || undefined}>
                <ul className="min-h-0 space-y-0.5 overflow-hidden">
                  {grupo.itens.map((item) => {
                    const Icone = ICONES[item.icone];
                    const atual = estaEm(item.href);
                    const conta = item.icone === "alertas" && alertas > 0;
                    return (
                      <li key={item.href}>
                        <Link
                          href={item.href}
                          aria-current={atual ? "page" : undefined}
                          aria-label={recolhido ? item.rotulo + (conta ? `, ${alertas} ${alertas === 1 ? "alerta" : "alertas"}` : "") : undefined}
                          onClick={() => {
                            esconder();
                            aoNavegar?.();
                          }}
                          onPointerEnter={recolhido ? mostrar(item.rotulo) : undefined}
                          onPointerLeave={esconder}
                          onFocus={recolhido ? (e) => e.currentTarget.matches(":focus-visible") && mostrar(item.rotulo)(e) : undefined}
                          onBlur={esconder}
                          className={`relative flex h-9.5 items-center gap-3 overflow-hidden rounded-md px-3.5 font-medium whitespace-nowrap -outline-offset-3! transition-colors before:absolute before:inset-y-2 before:left-0 before:w-0.75 before:rounded-r-full lg:[@media(max-height:50rem)]:h-8.5 max-lg:h-11 ${
                            atual ? "bg-marinho-claro text-white before:bg-white" : "text-ceu hover:bg-white/8 hover:text-white"
                          }`}
                        >
                          <Icone size={20} className="flex-none" aria-hidden />
                          <span className={`menu-rotulo flex-1 ${recolhido ? "opacity-0" : ""}`}>{item.rotulo}</span>
                          {conta && (
                            <Contagem
                              total={alertas}
                              className={recolhido ? "absolute top-0.5 right-0.5 min-w-4.5! px-1! text-xs! leading-4.5!" : ""}
                            />
                          )}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </div>
          );
        })}
      </nav>
      {recolhido && dica && (
        <span
          aria-hidden
          style={{ top: dica.y }}
          className="pointer-events-none fixed left-20 z-30 -translate-y-1/2 rounded-md bg-tinta px-3 py-1.5 text-sm font-medium whitespace-nowrap text-white shadow-md ring-1 ring-white/15"
        >
          {dica.texto}
        </span>
      )}
    </>
  );
}

/**
 * Menu lateral. No computador fica fixo e pode ser recolhido; o conteúdo se ajusta pela marca data-recolhido (veja o
 * layout do sistema). Em telas menores vira uma barra no topo, que abre o menu por cima do conteúdo.
 */
export function Navegacao({ preferencia, ...dados }: Dados & { preferencia: string[] }) {
  const { grupos, alertas, nome, perfis } = dados;
  const [marcas, setMarcas] = useState(preferencia);
  const gaveta = useRef<HTMLDialogElement>(null);
  const recolhido = marcas.includes(RECOLHIDO);

  function alternar(marca: string) {
    const novas = marcas.includes(marca) ? marcas.filter((m) => m !== marca) : [...marcas, marca];
    setMarcas(novas);
    guardarMenu(novas);
  }

  const fecharGaveta = () => gaveta.current?.close();

  useEffect(() => {
    // Aberta e escondida, a gaveta deixaria a página sem responder.
    const computador = matchMedia("(min-width: 64rem)");
    const aoMudar = () => computador.matches && gaveta.current?.close();
    computador.addEventListener("change", aoMudar);
    return () => computador.removeEventListener("change", aoMudar);
  }, []);

  return (
    <>
      <header className="sobre-azul sticky top-0 z-20 flex items-center gap-2 bg-marinho px-5 py-2.5 text-white lg:hidden print:hidden">
        <Link href="/" className="mr-auto rounded-md">
          <Marca />
        </Link>
        {alertas > 0 && (
          <Link href="/alertas" className="rounded-md p-3">
            <Contagem total={alertas} />
          </Link>
        )}
        <button
          type="button"
          className="-mr-2 rounded-md p-3 hover:bg-marinho-claro"
          aria-haspopup="dialog"
          aria-label="Abrir menu"
          onClick={() => gaveta.current?.showModal()}
        >
          <Menu aria-hidden />
        </button>
      </header>

      <aside
        data-recolhido={recolhido || undefined}
        className={`menu-lateral peer sobre-azul fixed inset-y-0 left-0 z-20 hidden flex-col bg-marinho text-white lg:flex print:hidden ${
          recolhido ? "w-18" : "w-62"
        }`}
      >
        <div className={`flex flex-none items-center overflow-hidden ${recolhido ? "flex-col gap-2 pt-6" : "justify-between py-5 pr-3 pl-5.5"}`}>
          <Link href="/" className="rounded-md -outline-offset-2!">
            <Marca compacta={recolhido} />
          </Link>
          <button type="button" className={BOTAO} aria-label={recolhido ? "Expandir menu" : "Recolher menu"} onClick={() => alternar(RECOLHIDO)}>
            {recolhido ? <PanelLeftOpen size={20} aria-hidden /> : <PanelLeftClose size={20} aria-hidden />}
          </button>
        </div>
        <Itens grupos={grupos} alertas={alertas} recolhido={recolhido} fechados={marcas} aoAlternar={alternar} />
        <Conta nome={nome} perfis={perfis} recolhido={recolhido} />
      </aside>

      <dialog
        ref={gaveta}
        aria-label="Menu"
        className="menu-gaveta sobre-azul"
        onClick={(e) => e.target === e.currentTarget && fecharGaveta()}
      >
        <div className="flex h-full flex-col">
          <div className="flex flex-none items-center justify-between py-4 pr-3 pl-5.5">
            <Marca />
            <button type="button" className={BOTAO} aria-label="Fechar menu" onClick={fecharGaveta}>
              <X aria-hidden />
            </button>
          </div>
          <Itens grupos={grupos} alertas={alertas} recolhido={false} fechados={marcas} aoAlternar={alternar} aoNavegar={fecharGaveta} />
          <Conta nome={nome} perfis={perfis} recolhido={false} aoNavegar={fecharGaveta} />
        </div>
      </dialog>
    </>
  );
}
