import "./graficos.css";

export type Coluna = { id: string; rotulo: string; curto: string; valor: number; texto: string; detalhes?: string[] };

/** Divide o eixo em passos fáceis de ler. Em contagens, só passos inteiros. */
export function marcasDoEixo(maior: number, inteiro: boolean): number[] {
  if (maior <= 0) return [0];
  const base = 10 ** Math.floor(Math.log10(maior / 4));
  const passo = (inteiro ? [1, 2, 5, 10] : [1, 2, 2.5, 5, 10]).map((m) => m * base).find((p) => p >= maior / 4)!;
  const certo = inteiro ? Math.max(1, passo) : passo;
  return Array.from({ length: Math.ceil(maior / certo) + 1 }, (_, i) => i * certo);
}

const MAXIMO_ROTULOS = 8;

/**
 * Uma medida ao longo do tempo. Os detalhes aparecem ao passar o mouse ou tocar
 * na coluna; quem usa o gráfico deixa os mesmos números por escrito na tela.
 */
export function GraficoColunas(props: {
  colunas: Coluna[];
  eixoY: string;
  eixoX: string;
  inteiro?: boolean;
  /** Mensagem no lugar das colunas, quando não há o que mostrar. */
  vazio?: string;
}) {
  const { colunas, inteiro = false, vazio } = props;
  const marcas = marcasDoEixo(vazio ? 0 : Math.max(0, ...colunas.map((c) => c.valor)), inteiro).reverse();
  const linhas = vazio ? [4, 3, 2, 1, 0] : marcas;
  const topo = marcas[0] || 1;
  const salto = Math.ceil(colunas.length / MAXIMO_ROTULOS);
  const lado = (i: number) =>
    i < colunas.length / 4 ? "left-0" : i >= (colunas.length * 3) / 4 ? "right-0" : "left-1/2 -translate-x-1/2";

  return (
    <div className="@container flex flex-1 flex-col">
      <p className="mb-3 text-sm text-tinta-suave" aria-hidden>
        {props.eixoY}
      </p>
      {vazio && <p className="sr-only">{vazio}</p>}
      <div className="flex min-h-52 flex-1 gap-2.5" aria-hidden>
        <div className="flex min-w-4 flex-none flex-col justify-between text-right text-sm text-tinta-suave">
          {linhas.map((m) => (
            <span key={m} className="h-0 -translate-y-1.5 leading-none">
              {(!vazio || m === 0) && m.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}
            </span>
          ))}
        </div>
        <div className="relative min-w-0 flex-1">
          <div className="absolute inset-0 flex flex-col justify-between">
            {linhas.map((m) => (
              <span key={m} className={`h-px ${m === 0 ? "bg-contorno" : "bg-linha"}`} />
            ))}
          </div>
          {vazio ? (
            <p className="absolute inset-0 grid place-items-center px-4 text-center text-balance text-tinta-suave">
              <span className="rounded bg-white px-3 py-1">{vazio}</span>
            </p>
          ) : (
            <div className="absolute inset-0 flex">
              {colunas.map((c, i) => (
                <div
                  key={c.id}
                  className="group relative flex h-full min-w-0 flex-1 items-end justify-center px-px hover:bg-gelo"
                >
                  <span
                    className="grafico-barra w-full max-w-9 rounded-t bg-azul group-hover:bg-marinho-claro"
                    style={{ height: c.valor > 0 ? `max(2px, ${(c.valor / topo) * 100}%)` : 0 }}
                  />
                  <span
                    className={`pointer-events-none absolute top-1 z-10 hidden rounded-md bg-marinho px-3 py-2 text-sm whitespace-nowrap text-white shadow-lg group-hover:block ${lado(i)}`}
                  >
                    <span className="block text-ceu">{c.rotulo}</span>
                    <span className="block text-base font-semibold">{c.texto}</span>
                    {c.detalhes?.map((d) => (
                      <span key={d} className="block">
                        {d}
                      </span>
                    ))}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
      <div className="mt-1.5 flex gap-2.5 text-sm text-tinta-suave" aria-hidden>
        {/* O mesmo espaço dos números do eixo, para o rótulo cair embaixo da coluna. */}
        <div className="invisible h-5 min-w-4 flex-none">
          {linhas.map((m) => (
            <span key={m} className="block h-0">
              {(!vazio || m === 0) && m.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}
            </span>
          ))}
        </div>
        <div className="flex h-5 min-w-0 flex-1">
          {colunas.map((c, i) => (
            <span key={c.id} className="relative min-w-0 flex-1">
              {i % salto === 0 && (
                // Em tela estreita, um rótulo sim e outro não.
                <span className={`absolute left-1/2 -translate-x-1/2 whitespace-nowrap ${(i / salto) % 2 ? "hidden @sm:block" : ""}`}>
                  {c.curto}
                </span>
              )}
            </span>
          ))}
        </div>
      </div>
      <p className="mt-1 text-center text-sm text-tinta-suave" aria-hidden>
        {props.eixoX}
      </p>
    </div>
  );
}
