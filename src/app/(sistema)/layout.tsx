import { cookies } from "next/headers";
import { AvisaAlertas } from "@/componentes/avisa-alertas";
import { CONSULTA_MS } from "@/lib/ambiente";
import { AoVivo } from "@/componentes/ao-vivo";
import { Avisos } from "@/componentes/aviso";
import { Navegacao, type GrupoMenu, type ItemMenu } from "@/componentes/navegacao";
import { exigirUsuario } from "@/lib/acesso/atual";
import { PERFIS, pode, type Permissao } from "@/lib/acesso/permissoes";
import { situacaoDasTelas } from "@/lib/alertas";
import { COOKIE_MENU, lerMenu } from "@/lib/menu";

type Grupo = Omit<GrupoMenu, "itens"> & { itens: (ItemMenu & { permissao?: Permissao })[] };

const MENU: Grupo[] = [
  {
    id: "monitoramento",
    rotulo: "Monitoramento",
    itens: [
      { href: "/", rotulo: "Início", icone: "inicio" },
      { href: "/alertas", rotulo: "Alertas", icone: "alertas" },
    ],
  },
  {
    id: "operacao",
    rotulo: "Operação",
    itens: [
      { href: "/portaria", rotulo: "Portaria", icone: "portaria", permissao: "portaria.operar" },
      { href: "/classificacao", rotulo: "Classificação", icone: "classificacao", permissao: "classificacao.operar" },
      { href: "/patio", rotulo: "Pátio", icone: "patio", permissao: "patio.operar" },
      { href: "/tombadores", rotulo: "Tombadores", icone: "tombadores", permissao: "tombador.operar" },
      { href: "/paradas", rotulo: "Paradas", icone: "paradas", permissao: "paradas.registrar" },
      { href: "/cargas", rotulo: "Cargas", icone: "cargas" },
      { href: "/rastreabilidade", rotulo: "Rastreabilidade", icone: "rastreabilidade", permissao: "rastreabilidade.ver" },
    ],
  },
  {
    id: "gestao",
    rotulo: "Gestão",
    itens: [
      { href: "/indicadores", rotulo: "Indicadores", icone: "indicadores", permissao: "indicadores.ver" },
      { href: "/relatorios", rotulo: "Relatórios", icone: "relatorios", permissao: "relatorios.ver" },
    ],
  },
  {
    id: "administracao",
    rotulo: "Administração",
    itens: [
      { href: "/cadastros", rotulo: "Cadastros", icone: "cadastros", permissao: "cadastros.ver" },
      { href: "/usuarios", rotulo: "Usuários", icone: "usuarios", permissao: "usuarios.gerenciar" },
      { href: "/alteracoes", rotulo: "Histórico de alterações", icone: "alteracoes", permissao: "auditoria.ver" },
      { href: "/copias", rotulo: "Cópias de segurança", icone: "copias", permissao: "copias.gerenciar" },
    ],
  },
];

export default async function LayoutSistema({ children }: { children: React.ReactNode }) {
  const usuario = await exigirUsuario();
  const { versao, alertas } = await situacaoDasTelas();
  const preferencia = lerMenu((await cookies()).get(COOKIE_MENU)?.value);
  const grupos = MENU.map((grupo) => ({
    ...grupo,
    itens: grupo.itens.filter((item) => !item.permissao || pode(usuario, item.permissao)),
  })).filter((grupo) => grupo.itens.length > 0);

  return (
    <>
      <Navegacao
        grupos={grupos}
        alertas={alertas.length}
        nome={usuario.nome}
        perfis={usuario.perfis.map((p) => PERFIS[p].rotulo).join(", ")}
        preferencia={preferencia}
      />
      <main className="conteudo px-5 py-6 sm:px-6 lg:ml-62 lg:py-7 lg:peer-data-recolhido:ml-18 xl:px-8 print:m-0! print:p-0!">
        <div className="mx-auto max-w-640">
          <AoVivo versao={versao} agora={new Date().getTime()} consultaMs={CONSULTA_MS}>
            <Avisos>
              <AvisaAlertas alertas={alertas.map(({ chave, texto }) => ({ chave, texto }))} />
              {children}
            </Avisos>
          </AoVivo>
        </div>
      </main>
    </>
  );
}
