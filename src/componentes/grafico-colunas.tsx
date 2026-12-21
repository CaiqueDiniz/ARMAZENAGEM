export type Coluna = { rotulo: string; curto: string; valor: number; texto: string };

/** Arredonda o topo do eixo para um número fácil de ler. Em contagens é par, para o meio ser inteiro. */
function topoDoEixo(maior: number, inteiro: boolean) {
  if (maior <= 0) return inteiro ? 2 : 1;
  const base = 10 ** Math.floor(Math.log10(maior));
  const passos = inteiro ? [2, 4, 6, 8, 10] : [1, 2, 3, 4, 5, 6, 8, 10];
  return passos.map((m) => m * base).find((t) => t >= maior)!;
}

const MAXIMO_ROTULOS = 8;

/**
 * Uma medida ao longo do tempo. O valor aparece ao passar o mouse ou tocar na
 * coluna; a tabela que acompanha o gráfico traz os mesmos números por escrito.
 */
export function GraficoColunas(props: { titulo: string; colunas: Coluna[]; inteiro?: boolean }) {
  const { titulo, colunas, inteiro = false } = props;
  const topo = topoDoEixo(Math.max(0, ...colunas.map((c) => c.valor)), inteiro);
  const marcas = [topo, topo / 2, 0];
  const salto = Math.ceil(colunas.length / MAXIMO_ROTULOS);
  const lado = (i: number) =>
    i < colunas.length / 4 ? "left-0" : i >= (colunas.length * 3) / 4 ? "right-0" : "left-1/2 -translate-x-1/2";

  return (
    <figure className="min-w-0 rounded-lg bg-white px-5 pt-4 pb-3 ring-1 ring-linha">
      <figcaption className="mb-5 font-semibold">{titulo}</figcaption>
      <div className="flex gap-2.5" aria-hidden>
        <div className="flex h-44 flex-none flex-col justify-between text-right text-sm text-tinta-suave">
          {marcas.map((m) => (
            <span key={m} className="h-0 leading-none -translate-y-1.5">
              {m.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}
            </span>
          ))}
        </div>
        <div className="min-w-0 flex-1">
          <div className="relative h-44">
            <div className="absolute inset-0 flex flex-col justify-between">
              {marcas.map((m) => (
                <span key={m} className={`h-px ${m === 0 ? "bg-contorno" : "bg-linha"}`} />
              ))}
            </div>
            <div className="absolute inset-0 flex">
              {colunas.map((c, i) => (
                <div key={c.rotulo} className="group relative flex h-full min-w-0 flex-1 items-end justify-center px-px hover:bg-gelo/70">
                  <span
                    className="w-full max-w-7 rounded-t bg-azul group-hover:bg-azul-escuro"
                    style={{ height: c.valor > 0 ? `max(2px, ${(c.valor / topo) * 100}%)` : 0 }}
                  />
                  <span
                    className={`pointer-events-none absolute bottom-full z-10 mb-1 hidden rounded bg-marinho px-2.5 py-1.5 text-sm whitespace-nowrap text-white group-hover:block ${lado(i)}`}
                  >
                    <span className="block font-semibold">{c.texto}</span>
                    {c.rotulo}
                  </span>
                </div>
              ))}
            </div>
          </div>
          <div className="mt-1.5 flex h-5 text-sm text-tinta-suave">
            {colunas.map((c, i) => (
              <span key={c.rotulo} className="relative min-w-0 flex-1">
                {i % salto === 0 && <span className="absolute left-1/2 -translate-x-1/2 whitespace-nowrap">{c.curto}</span>}
              </span>
            ))}
          </div>
        </div>
      </div>
    </figure>
  );
}
