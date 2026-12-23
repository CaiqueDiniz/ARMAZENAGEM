import { AvisaAlertas } from "@/componentes/avisa-alertas";
import { CONSULTA_MS } from "@/lib/ambiente";
import { AoVivo } from "@/componentes/ao-vivo";
import { Avisos } from "@/componentes/aviso";
import { Navegacao, type ItemMenu } from "@/componentes/navegacao";
import { exigirUsuario } from "@/lib/acesso/atual";
import { PERFIS, pode, type Permissao } from "@/lib/acesso/permissoes";
import { situacaoDasTelas } from "@/lib/alertas";

const MENU: (ItemMenu & { permissao?: Permissao })[] = [
  { href: "/", rotulo: "Início", icone: "inicio" },
  { href: "/alertas", rotulo: "Alertas", icone: "alertas" },
  { href: "/portaria", rotulo: "Portaria", icone: "portaria", permissao: "portaria.operar" },
  { href: "/classificacao", rotulo: "Classificação", icone: "classificacao", permissao: "classificacao.operar" },
  { href: "/patio", rotulo: "Pátio", icone: "patio", permissao: "patio.operar" },
  { href: "/tombadores", rotulo: "Tombadores", icone: "tombadores", permissao: "tombador.operar" },
  { href: "/paradas", rotulo: "Paradas", icone: "paradas", permissao: "paradas.registrar" },
  { href: "/cargas", rotulo: "Cargas", icone: "cargas" },
  { href: "/rastreabilidade", rotulo: "Rastreabilidade", icone: "rastreabilidade", permissao: "rastreabilidade.ver" },
  { href: "/indicadores", rotulo: "Indicadores", icone: "indicadores", permissao: "indicadores.ver" },
  { href: "/relatorios", rotulo: "Relatórios", icone: "relatorios", permissao: "relatorios.ver" },
  { href: "/cadastros", rotulo: "Cadastros", icone: "cadastros", permissao: "cadastros.ver" },
  { href: "/usuarios", rotulo: "Usuários", icone: "usuarios", permissao: "usuarios.gerenciar" },
  { href: "/alteracoes", rotulo: "Histórico de alterações", icone: "alteracoes", permissao: "auditoria.ver" },
  { href: "/copias", rotulo: "Cópias de segurança", icone: "copias", permissao: "copias.gerenciar" },
];

export default async function LayoutSistema({ children }: { children: React.ReactNode }) {
  const usuario = await exigirUsuario();
  const { versao, alertas } = await situacaoDasTelas();
  const itens = MENU.filter((item) => !item.permissao || pode(usuario, item.permissao));

  return (
    <>
      <Navegacao
        itens={itens}
        alertas={alertas.length}
        nome={usuario.nome} perfis={usuario.perfis.map((p) => PERFIS[p].rotulo).join(", ")} />
      <main className="px-5 py-7 lg:ml-64 lg:px-10 lg:py-9 print:m-0! print:p-0!">
        <div className="mx-auto max-w-7xl">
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
