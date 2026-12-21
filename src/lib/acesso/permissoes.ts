import type { Perfil } from "../dados/tipos";

export type Permissao =
  | "portaria.operar"
  | "classificacao.operar"
  | "patio.operar"
  | "tombador.operar"
  | "paradas.registrar"
  | "ocorrencias.registrar"
  /** Cancelar carga, corrigir o silo de destino e corrigir paradas. */
  | "excecoes.autorizar"
  | "rastreabilidade.ver"
  | "indicadores.ver"
  | "relatorios.ver"
  | "cadastros.ver"
  | "cadastros.editar"
  | "usuarios.gerenciar"
  | "auditoria.ver"
  | "copias.gerenciar";

const GESTAO: Permissao[] = [
  "portaria.operar",
  "classificacao.operar",
  "patio.operar",
  "tombador.operar",
  "paradas.registrar",
  "ocorrencias.registrar",
  "excecoes.autorizar",
  "rastreabilidade.ver",
  "indicadores.ver",
  "relatorios.ver",
  "cadastros.ver",
  "cadastros.editar",
  "auditoria.ver",
];

export const PERFIS: Record<Perfil, { rotulo: string; descricao: string; permissoes: Permissao[] }> = {
  administrador: {
    rotulo: "Administrador",
    descricao: "Acesso completo, incluindo usuários e cópias de segurança.",
    permissoes: [...GESTAO, "usuarios.gerenciar", "copias.gerenciar"],
  },
  gestor: {
    rotulo: "Gestor",
    descricao: "Toda a operação, indicadores, relatórios, cadastros, exceções e histórico de alterações.",
    permissoes: GESTAO,
  },
  portaria: {
    rotulo: "Portaria",
    descricao: "Registra entrada e saída de caminhões.",
    permissoes: ["portaria.operar", "ocorrencias.registrar"],
  },
  classificacao: {
    rotulo: "Classificação",
    descricao: "Classifica e libera as cargas. Registra paradas.",
    permissoes: ["classificacao.operar", "paradas.registrar", "ocorrencias.registrar"],
  },
  patio: {
    rotulo: "Pátio",
    descricao: "Organiza a fila e convoca caminhões. Registra paradas.",
    permissoes: ["patio.operar", "paradas.registrar", "ocorrencias.registrar"],
  },
  tombador: {
    rotulo: "Operador de tombador",
    descricao: "Faz o checklist e a descarga. Registra paradas.",
    permissoes: ["tombador.operar", "paradas.registrar", "ocorrencias.registrar"],
  },
  painel: {
    rotulo: "Painel de TV e consulta",
    descricao: "Só vê, não registra nada. Na TV, fica conectado por 90 dias.",
    permissoes: ["rastreabilidade.ver", "indicadores.ver"],
  },
};

export const NOMES_PERFIS = Object.keys(PERFIS) as Perfil[];
export const ehSoPainel = (perfis: Perfil[]) => perfis.every((p) => p === "painel");
export const ehPerfil = (p: string): p is Perfil => Object.hasOwn(PERFIS, p);

export function pode(usuario: { perfis: Perfil[] }, permissao: Permissao): boolean {
  return usuario.perfis.some((p) => PERFIS[p].permissoes.includes(permissao));
}
