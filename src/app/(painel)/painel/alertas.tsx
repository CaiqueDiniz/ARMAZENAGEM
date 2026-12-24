import { CircleCheck, TriangleAlert } from "lucide-react";
import { Decorrido } from "@/componentes/ao-vivo";
import { quando } from "@/componentes/equipamento";
import type { Ocorrencia } from "@/lib/painel";
import { Alternancia } from "./alternancia";

const AO_LADO = 3;

function Cartao({ o }: { o: Ocorrencia }) {
  return (
    <div className="tv-ocorrencia" data-cor={o.cor}>
      <p className="tv-ocorrencia-alvo">
        <span className="truncate">{o.alvo}</span>
        <strong>
          <Decorrido desde={o.desde} />
        </strong>
      </p>
      <p className="truncate font-semibold">{o.tipo}</p>
      <p className="tv-suave truncate">
        Desde {quando(o.desde)}. {o.detalhe}
      </p>
    </div>
  );
}

/** O mais atrasado não sai da tela. Os outros se revezam ao lado dele. */
export function AlertasDaTv({ total, ocorrencias }: { total: number; ocorrencias: Ocorrencia[] }) {
  const [primeira, ...demais] = ocorrencias;
  return (
    <section className="tv-alertas" data-ativo={total > 0 || undefined}>
      <h2 className="tv-alertas-total">
        {total > 0 ? <TriangleAlert aria-hidden /> : <CircleCheck aria-hidden />}
        {total > 0 ? (
          <span>
            <strong>{total}</strong> {total === 1 ? "alerta ativo" : "alertas ativos"}
          </span>
        ) : (
          <span>Nenhum alerta ativo</span>
        )}
      </h2>
      {primeira && (
        <Alternancia fixo={<Cartao o={primeira} />} porPagina={AO_LADO} porFileira={AO_LADO} className="tv-ocorrencias">
          {demais.map((o) => (
            <li key={o.chave}>
              <Cartao o={o} />
            </li>
          ))}
        </Alternancia>
      )}
    </section>
  );
}
