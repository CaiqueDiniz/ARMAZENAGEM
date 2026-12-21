import type { Metadata } from "next";
import Link from "next/link";
import { Decorrido } from "@/componentes/ao-vivo";
import { Cabecalho } from "@/componentes/cabecalho";
import { Lista } from "@/componentes/lista-cargas";
import { Placa } from "@/componentes/placa";
import { exigirUsuario } from "@/lib/acesso/atual";
import { pode } from "@/lib/acesso/permissoes";
import { situacaoDasTelas } from "@/lib/alertas";
import { escreverMinutos } from "@/lib/texto";

export const metadata: Metadata = { title: "Alertas" };

export default async function PaginaAlertas() {
  const usuario = await exigirUsuario();
  const { alertas } = await situacaoDasTelas();
  return (
    <>
      <Cabecalho titulo="Alertas" descricao="Caminhões e paradas que passaram do limite de tempo, do maior atraso para o menor.">
        {pode(usuario, "cadastros.ver") && (
          <Link href="/cadastros/limites" className="botao botao-secundario">
            Limites de tempo
          </Link>
        )}
      </Cabecalho>
      <Lista vazio="Tudo dentro do tempo. Quando algo passar do limite, aparece aqui.">
        {alertas.map((a) => {
          const abre = a.placa !== null || pode(usuario, "paradas.registrar");
          return (
            <li key={a.chave} className="flex flex-wrap items-center gap-x-5 gap-y-3 px-5 py-4">
              {a.placa && <Placa placa={a.placa} />}
              <div className="min-w-56 flex-1">
                <p className="font-semibold">{a.texto}</p>
                <p className="text-sm text-tinta-suave">
                  {a.detalhe}. Limite de {escreverMinutos(a.limite)}.
                </p>
              </div>
              <p className="text-lg">
                <span className="sr-only">Há </span>
                <Decorrido desde={a.desde} limite={a.limite} />
              </p>
              {abre && (
                <Link href={a.href} className="botao botao-secundario">
                  {a.placa ? "Abrir carga" : "Ver paradas"}
                </Link>
              )}
            </li>
          );
        })}
      </Lista>
    </>
  );
}
