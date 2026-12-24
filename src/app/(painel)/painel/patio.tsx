import { Decorrido, Recente } from "@/componentes/ao-vivo";
import type { CargaNaTela } from "@/componentes/lista-cargas";
import { Placa } from "@/componentes/placa";
import { em } from "@/lib/cargas/consulta";
import { porOrdem } from "@/lib/cargas/servico";
import { Alternancia } from "./alternancia";

const MAXIMO_CHAMADOS = 3;
/** Quantos da fila cabem abaixo de zero, um, dois ou três chamados. */
const CABEM_NA_FILA = [9, 8, 6, 5];

function Titulo({ nome, total }: { nome: string; total: number }) {
  return (
    <h2 className="text-xl">
      {nome} <span className="font-medium text-tinta-suave">{total}</span>
    </h2>
  );
}

/**
 * O motorista precisa achar a própria placa de longe, então quem foi chamado
 * aparece maior. Não mostra nomes: a TV fica à vista de todos.
 */
export function PatioDaTv({ cargas }: { cargas: CargaNaTela[] }) {
  const fila = em(cargas, "patio").sort((a, b) => porOrdem(a.carga, b.carga));
  const chamados = em(cargas, "convocado", "encaminhado").sort((a, b) =>
    (b.carga.marcos.convocacao ?? "").localeCompare(a.carga.marcos.convocacao ?? ""),
  );
  return (
    <section className="tv-patio cartao">
      <div>
        <Alternancia titulo={<Titulo nome="Chamados" total={chamados.length} />} porPagina={MAXIMO_CHAMADOS} className="tv-chamados">
          {chamados.map(({ carga }) => (
            <li key={carga.id}>
              <Recente desde={carga.marcos.convocacao ?? carga.atualizadoEm}>
                <div className="tv-chamado">
                  <span className="tv-placa">
                    <Placa placa={carga.placa} tamanho="tv" />
                  </span>
                  <p>{carga.tombadorNome}</p>
                </div>
              </Recente>
            </li>
          ))}
        </Alternancia>
        {chamados.length === 0 && <p className="tv-suave">Nenhum caminhão chamado.</p>}
      </div>
      <div className="tv-fila-area">
        <Alternancia
          titulo={<Titulo nome="Na fila" total={fila.length} />}
          porPagina={CABEM_NA_FILA[Math.min(MAXIMO_CHAMADOS, chamados.length)]}
          className="tv-fila"
        >
          {fila.map(({ carga, espera }, i) => (
            <li key={carga.id}>
              <span className="tv-posicao">{i + 1}</span>
              <span className="tv-placa">
                <Placa placa={carga.placa} tamanho="tv" />
              </span>
              <span className="min-w-0 flex-1 truncate">{carga.produtoNome}</span>
              {espera && <Decorrido {...espera} />}
            </li>
          ))}
        </Alternancia>
        {fila.length === 0 && <p className="tv-suave">A fila está vazia.</p>}
      </div>
    </section>
  );
}
