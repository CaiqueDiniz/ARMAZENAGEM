import { IlustracaoUnidade } from "@/componentes/ilustracao";
import { Marca } from "@/componentes/marca";

export default function LayoutAcesso({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh bg-white max-lg:grid-rows-[auto_1fr] lg:grid-cols-[1.25fr_1fr]">
      <div className="flex flex-col justify-between overflow-hidden bg-marinho text-white">
        <Marca grande className="px-6 py-5 lg:px-12 lg:pt-12" />
        <IlustracaoUnidade className="hidden w-full px-12 pb-16 lg:block" />
      </div>
      <main className="flex justify-center px-6 py-10 lg:items-center">
        <div className="w-full max-w-sm">{children}</div>
      </main>
    </div>
  );
}
