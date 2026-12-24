import type { Metadata } from "next";
import { Suspense } from "react";
import { Cabecalho } from "@/componentes/cabecalho";
import { MenuExportar } from "@/componentes/menu-exportar";
import { exigirPermissao } from "@/lib/acesso/atual";
import { pode } from "@/lib/acesso/permissoes";
import { listarCadastro } from "@/lib/cadastros/servico";
import { armazenamento } from "@/lib/dados";
import type { Turno } from "@/lib/dados/tipos";
import { enderecoCom, leitorDe, lerPeriodo, type Parametros } from "@/lib/parametros";
import { Filtros } from "./filtros";
import { Carregando, Resultados } from "./resultados";

export const metadata: Metadata = { title: "Indicadores" };

export default async function PaginaIndicadores({ searchParams }: { searchParams: Promise<Parametros> }) {
  const usuario = await exigirPermissao("indicadores.ver");
  const ler = leitorDe(await searchParams);
  const filtro = { ...lerPeriodo(ler, 7), produto: ler("produto"), tombador: ler("tombador"), turno: ler("turno") };
  const [produtos, tombadores, turnos] = await Promise.all([
    listarCadastro(armazenamento, "produtos"),
    listarCadastro(armazenamento, "tombadores"),
    listarCadastro(armazenamento, "turnos") as Promise<unknown> as Promise<Turno[]>,
  ]);
  const relatorio = { tipo: "desempenho", ...filtro };

  return (
    <>
      <Cabecalho
        titulo="Indicadores operacionais"
        descricao={
          <>
            Análise de desempenho do recebimento de grãos
            <span className="block text-sm">Os números de descarga consideram a data em que ela terminou.</span>
          </>
        }
      >
        {pode(usuario, "relatorios.ver") && (
          <MenuExportar
            pdf={enderecoCom("/relatorios/arquivo", { ...relatorio, formato: "pdf" })}
            excel={enderecoCom("/relatorios/arquivo", { ...relatorio, formato: "xlsx" })}
            previa={enderecoCom("/relatorios", relatorio)}
          />
        )}
      </Cabecalho>

      <Filtros
        filtro={filtro}
        escolhido={["de", "ate", "produto", "tombador", "turno"].some((nome) => ler(nome))}
        produtos={produtos}
        tombadores={tombadores}
        turnos={turnos.filter((t) => t.ativo)}
      />

      {/* A chave faz a troca de filtro mostrar o carregamento; a atualização automática não troca a chave. */}
      <Suspense key={JSON.stringify(filtro)} fallback={<Carregando />}>
        <Resultados filtro={filtro} produtos={produtos.map((p) => p.id)} tombador={tombadores.find((t) => t.id === filtro.tombador)} />
      </Suspense>
    </>
  );
}
