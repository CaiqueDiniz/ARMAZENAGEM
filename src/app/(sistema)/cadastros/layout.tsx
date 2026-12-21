import { AbasCadastros } from "./abas";

export default function LayoutCadastros({ children }: { children: React.ReactNode }) {
  return (
    <div className="gap-9 xl:grid xl:grid-cols-[14rem_minmax(0,1fr)]">
      <AbasCadastros />
      <div>{children}</div>
    </div>
  );
}
